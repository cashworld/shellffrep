
import { Injectable, OnModuleInit, Logger, ServiceUnavailableException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction, LAMPORTS_PER_SOL, ConfirmOptions } from '@solana/web3.js';
import { getOrCreateAssociatedTokenAccount, createTransferInstruction, createBurnInstruction, getMint } from '@solana/spl-token';
import { SecretsManagerClient, GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import * as anchor from '@coral-xyz/anchor';
import * as bs58 from 'bs58';
import * as bip39 from 'bip39';
import { derivePath } from 'ed25519-hd-key';
import axios from 'axios';
import { Buffer } from 'buffer';

// Constants for validation
const MAX_DERIVATION_INDEX = 2_147_483_647; // Max safe BIP32 index
const DEFAULT_TRANSACTION_TIMEOUT_MS = 60000; // 60 seconds

@Injectable()
export class BlockchainService implements OnModuleInit {
  private connection: Connection;
  private readonly logger = new Logger(BlockchainService.name);
  private hotWallet: Keypair | null = null;
  private masterSeed: Buffer | null = null;
  private shcMintAddress: PublicKey | null = null;
  private programId: PublicKey | null = null;
  private provider: anchor.AnchorProvider | null = null;
  private program: anchor.Program | null = null;
  private secretsManager: SecretsManagerClient;

  // Helius Config
  private readonly HELIUS_API_KEY: string;
  private readonly HELIUS_WEBHOOK_ID: string;
  private readonly isProduction: boolean;

  constructor(private configService: ConfigService) {
      this.HELIUS_API_KEY = this.configService.get<string>('HELIUS_API_KEY', '');
      this.HELIUS_WEBHOOK_ID = this.configService.get<string>('HELIUS_WEBHOOK_ID', '');
      this.isProduction = this.configService.get('NODE_ENV') === 'production';
  }

  async onModuleInit() {
    const rpcUrl = this.configService.get<string>('SOLANA_RPC_URL');
    if (!rpcUrl) {
      throw new Error('SOLANA_RPC_URL environment variable is missing');
    }
    
    // Use 'confirmed' to balance speed/safety
    this.connection = new Connection(rpcUrl, 'confirmed');
    
    // Initialize AWS Secrets Manager
    const region = this.configService.get('AWS_REGION') || 'us-east-1';
    this.secretsManager = new SecretsManagerClient({ region });
    
    await this.loadHotWallet();
    await this.loadMasterSeed();

    const mintStr = this.configService.get<string>('SHC_MINT_ADDRESS');
    if (mintStr) {
        try {
            this.shcMintAddress = new PublicKey(mintStr);
        } catch (e) {
            this.logger.error(`Invalid SHC_MINT_ADDRESS: ${mintStr}`, e);
        }
    }
    
    // Initialize Anchor Provider if wallet exists
    if (this.hotWallet) {
        const wallet = new anchor.Wallet(this.hotWallet);
        this.provider = new anchor.AnchorProvider(this.connection, wallet, { preflightCommitment: 'confirmed' });
        
        const progIdStr = this.configService.get<string>('SHELLFF_PROGRAM_ID');
        if (progIdStr) {
            try {
                this.programId = new PublicKey(progIdStr);
            } catch (e) {
                this.logger.error(`Invalid SHELLFF_PROGRAM_ID: ${progIdStr}`, e);
            }
        }
    }
  }

  private async loadHotWallet() {
      const secretArn = this.configService.get<string>('HOT_WALLET_SECRET_ARN');
      const isProd = this.isProduction;
      let secretKeyString: string | undefined;

      // 1. Try AWS Secrets Manager (Mandatory in Prod if configured, Preferred in Dev)
      if (secretArn) {
          try {
              this.logger.log(`Fetching Hot Wallet key from Secrets Manager: ${secretArn}`);
              const command = new GetSecretValueCommand({ SecretId: secretArn });
              const response = await this.secretsManager.send(command);
              secretKeyString = response.SecretString;
          } catch (e) {
              this.logger.error(`Failed to load key from Secrets Manager`, e);
              if (isProd) throw new Error('CRITICAL: Failed to load Hot Wallet from Secrets Manager in Production.');
          }
      }

      // 2. Fallback to Env Var (Dev Only)
      if (!secretKeyString && !isProd) {
          secretKeyString = this.configService.get<string>('PLATFORM_WALLET_SECRET');
          if (secretKeyString) {
              this.logger.warn('WARNING: Using insecure env var for Hot Wallet. DO NOT USE IN PRODUCTION.');
          }
      }

      if (!secretKeyString) {
          if (isProd) throw new Error('CRITICAL: Hot Wallet key not found.');
          this.logger.warn('Hot Wallet not configured. Blockchain features disabled.');
          return;
      }

      try {
          if (secretKeyString.startsWith('[')) {
              const secret = Uint8Array.from(JSON.parse(secretKeyString));
              this.hotWallet = Keypair.fromSecretKey(secret);
          } else {
              const secret = bs58.decode(secretKeyString);
              this.hotWallet = Keypair.fromSecretKey(secret);
          }
          this.logger.log(`Hot Wallet initialized: ${this.hotWallet.publicKey.toBase58()}`);
      } catch (e) {
          this.logger.error('Failed to parse Hot Wallet key', e);
          throw new Error('Invalid Hot Wallet Key Format');
      }
  }

  private async loadMasterSeed() {
      const mnemonic = this.configService.get<string>('HD_WALLET_MNEMONIC');
      if (mnemonic) {
          try {
             this.masterSeed = await bip39.mnemonicToSeed(mnemonic);
             this.logger.log('HD Master Seed initialized for ephemeral address generation.');
          } catch (e) {
              this.logger.error('Failed to derive master seed from mnemonic', e);
          }
      } else {
          this.logger.warn('HD_WALLET_MNEMONIC not set. Deposit generation will fail.');
      }
  }

  // --- HD Wallet Methods ---

  deriveDepositAddress(index: number, accountIndex: number = 0): string {
      // Input validation
      if (!Number.isInteger(index) || index < 0 || index > MAX_DERIVATION_INDEX) {
          throw new BadRequestException(`Invalid index: must be between 0 and ${MAX_DERIVATION_INDEX}`);
      }
      if (!Number.isInteger(accountIndex) || accountIndex < 0 || accountIndex > MAX_DERIVATION_INDEX) {
          throw new BadRequestException(`Invalid accountIndex: must be between 0 and ${MAX_DERIVATION_INDEX}`);
      }
      
      if (!this.masterSeed) {
          throw new ServiceUnavailableException('Master Seed not initialized');
      }
      
      const path = `m/44'/501'/${accountIndex}'/0'/${index}'`;
      const derivedSeed = derivePath(path, this.masterSeed.toString('hex')).key;
      const keypair = Keypair.fromSeed(derivedSeed);
      
      return keypair.publicKey.toBase58();
  }

  private derivePrivateKey(index: number, accountIndex: number = 0): Keypair {
      if (!this.masterSeed) {
          throw new ServiceUnavailableException('Master Seed not initialized');
      }
      
      // Runtime safeguard: Never allow this in development mode without proper controls
      if (!this.isProduction && this.configService.get('DISABLE_HD_KEY_DERIVATION') === 'true') {
          throw new Error('HD private key derivation is disabled in this environment');
      }
      
      // Validate inputs even though private
      if (!Number.isInteger(index) || index < 0 || index > MAX_DERIVATION_INDEX) {
          throw new Error(`Invalid derivation index: ${index}`);
      }
      
      const path = `m/44'/501'/${accountIndex}'/0'/${index}'`;
      const derivedSeed = derivePath(path, this.masterSeed.toString('hex')).key;
      return Keypair.fromSeed(derivedSeed);
  }

  async registerAddressWithHelius(address: string): Promise<void> {
      if (!this.HELIUS_API_KEY || !this.HELIUS_WEBHOOK_ID) {
          this.logger.warn('Helius credentials missing. Webhook registration skipped (Dev Mode).');
          return;
      }

      try {
          // Validate address format
          new PublicKey(address);
          
          // 1. Get current webhook details
          const getUrl = `https://api.helius.xyz/v0/webhooks/${this.HELIUS_WEBHOOK_ID}?api-key=${this.HELIUS_API_KEY}`;
          const currentConfig = await axios.get(getUrl, { timeout: 10000 });
          
          const addresses = currentConfig.data.accountAddresses || [];
          if (addresses.includes(address)) {
              this.logger.debug(`Address ${address} already registered with Helius`);
              return;
          }

          // 2. Update webhook with new address
          const updateUrl = `https://api.helius.xyz/v0/webhooks/${this.HELIUS_WEBHOOK_ID}?api-key=${this.HELIUS_API_KEY}`;
          await axios.put(updateUrl, {
              webhookURL: currentConfig.data.webhookURL,
              transactionTypes: ["Any"],
              accountAddresses: [...addresses, address],
              webhookType: "enhanced"
          }, { timeout: 10000 });
          
          this.logger.log(`Registered ${address} with Helius Webhook`);
      } catch (e: any) {
          this.logger.error('Failed to register address with Helius', e.response?.data || e.message);
          
          // In production, this is critical - throw to prevent silent failures
          if (this.isProduction) {
              throw new ServiceUnavailableException('Failed to register deposit address with monitoring service');
          }
      }
  }

  async removeAddressFromHelius(address: string): Promise<void> {
      if (!this.HELIUS_API_KEY || !this.HELIUS_WEBHOOK_ID) return;
      
      try {
          const getUrl = `https://api.helius.xyz/v0/webhooks/${this.HELIUS_WEBHOOK_ID}?api-key=${this.HELIUS_API_KEY}`;
          const currentConfig = await axios.get(getUrl, { timeout: 10000 });
          
          const addresses = currentConfig.data.accountAddresses || [];
          const newAddresses = addresses.filter((a: string) => a !== address);

          const updateUrl = `https://api.helius.xyz/v0/webhooks/${this.HELIUS_WEBHOOK_ID}?api-key=${this.HELIUS_API_KEY}`;
          await axios.put(updateUrl, {
              webhookURL: currentConfig.data.webhookURL,
              transactionTypes: ["Any"],
              accountAddresses: newAddresses,
              webhookType: "enhanced"
          }, { timeout: 10000 });
          
          this.logger.log(`Removed ${address} from Helius Webhook`);
      } catch (e: any) {
          this.logger.warn(`Failed to cleanup Helius address: ${e.message}`);
      }
  }

  async sweepFromDerived(index: number, accountIndex: number): Promise<{ signature: string; amount: number } | null> {
      if (!this.hotWallet) {
          this.logger.warn('Hot wallet not configured, cannot sweep');
          return null;
      }
      
      try {
          const childWallet = this.derivePrivateKey(index, accountIndex);
          const balance = await this.connection.getBalance(childWallet.publicKey);
          
          const prioritizationFees = await this.connection.getRecentPrioritizationFees({
              lockedWritableAccounts: [childWallet.publicKey, this.hotWallet.publicKey]
          });
          const maxFee = Math.max(...prioritizationFees.map(f => f.prioritizationFee), 0);
          const feeBuffer = 5000 + maxFee; 

          if (balance <= feeBuffer) {
              this.logger.debug(`Insufficient balance for sweep: ${balance} lamports (fee buffer: ${feeBuffer})`);
              return null;
          }

          const amountToSweep = balance - feeBuffer;

          const transaction = new Transaction().add(
            SystemProgram.transfer({
              fromPubkey: childWallet.publicKey,
              toPubkey: this.hotWallet.publicKey,
              lamports: amountToSweep,
            }),
          );

          const confirmOptions: ConfirmOptions = {
              commitment: 'confirmed',
              maxRetries: 5,
              preflightCommitment: 'confirmed'
          };

          const signature = await this.sendTransactionWithTimeout(
              transaction, 
              [childWallet], 
              confirmOptions,
              DEFAULT_TRANSACTION_TIMEOUT_MS
          );
          
          this.logger.log(`Swept ${amountToSweep / LAMPORTS_PER_SOL} SOL from derived address. Tx: ${signature}`);
          return { signature, amount: amountToSweep / LAMPORTS_PER_SOL };
      } catch (e: any) {
          this.logger.error(`Failed to sweep from derived address (index: ${index}, account: ${accountIndex})`, e);
          return null;
      }
  }

  private async sendTransactionWithTimeout(
      transaction: Transaction,
      signers: Keypair[],
      options: ConfirmOptions,
      timeoutMs: number
  ): Promise<string> {
      return Promise.race([
          sendAndConfirmTransaction(this.connection, transaction, signers, options),
          new Promise<never>((_, reject) => 
              setTimeout(() => reject(new Error('Transaction timeout')), timeoutMs)
          )
      ]);
  }

  getHotWalletAddress(): string | null {
      return this.hotWallet ? this.hotWallet.publicKey.toBase58() : null;
  }

  async sweepSol(fromSecretKey: string): Promise<{ signature: string; amount: number } | null> {
    if (!this.hotWallet) return null;
    
    try {
      const fromWallet = Keypair.fromSecretKey(bs58.decode(fromSecretKey));
      const balance = await this.connection.getBalance(fromWallet.publicKey);
      const feeBuffer = 5000;
      
      if (balance <= feeBuffer) return null;
      
      const amountToSweep = balance - feeBuffer;
      const transaction = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: fromWallet.publicKey,
          toPubkey: this.hotWallet.publicKey,
          lamports: amountToSweep,
        }),
      );
      
      const signature = await this.sendTransactionWithTimeout(
          transaction,
          [fromWallet],
          { commitment: 'confirmed', maxRetries: 5 },
          DEFAULT_TRANSACTION_TIMEOUT_MS
      );
      
      return { signature, amount: amountToSweep / LAMPORTS_PER_SOL };
    } catch (e: any) {
      this.logger.error('Legacy sweep failed', e);
      return null;
    }
  }
  
  async getSolBalance(address: string): Promise<number> {
    try {
      const pubKey = new PublicKey(address);
      const balance = await this.connection.getBalance(pubKey);
      return balance / LAMPORTS_PER_SOL;
    } catch (e: any) {
      this.logger.warn(`Failed to fetch balance for ${address}: ${e.message}`);
      return 0;
    }
  }

  async sendShcToken(toAddress: string, amount: number): Promise<string> {
      if (!this.hotWallet || !this.shcMintAddress) {
          throw new ServiceUnavailableException('Wallet or Token Mint not configured');
      }
      
      const toPubKey = new PublicKey(toAddress);
      const mintInfo = await getMint(this.connection, this.shcMintAddress);
      const decimals = mintInfo.decimals;
      
      const sourceAccount = await getOrCreateAssociatedTokenAccount(
          this.connection, 
          this.hotWallet, 
          this.shcMintAddress, 
          this.hotWallet.publicKey
      );
      
      const destAccount = await getOrCreateAssociatedTokenAccount(
          this.connection, 
          this.hotWallet, 
          this.shcMintAddress, 
          toPubKey
      );
      
      const rawAmount = Math.floor(amount * Math.pow(10, decimals)); 
      
      const transaction = new Transaction().add(
          createTransferInstruction(
              sourceAccount.address, 
              destAccount.address, 
              this.hotWallet.publicKey, 
              rawAmount
          )
      );
      
      const signature = await this.sendTransactionWithTimeout(
          transaction,
          [this.hotWallet],
          { commitment: 'confirmed', maxRetries: 5 },
          DEFAULT_TRANSACTION_TIMEOUT_MS
      );
      
      this.logger.log(`Sent ${amount} SHC to ${toAddress}. Tx: ${signature}`);
      return signature;
  }
  
  async swapSolForShc(amountSol: number): Promise<number> {
      this.logger.warn('swapSolForShc is using mock implementation');
      return amountSol * 1000; 
  }
  
  async burnShc(amountShc: number): Promise<string> {
      this.logger.warn('burnShc is using mock implementation');
      return "mock-burn-tx";
  }
}
