
use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

declare_id!("ShLLff7s5j1x7x3w9q1n5z5y2k8m4d3j9h6g2f1c");

#[program]
pub mod shellff {
    use super::*;

    // --- PLATFORM GOVERNANCE ---

    pub fn initialize_platform(ctx: Context<InitializePlatform>, admin_fee_bps: u16) -> Result<()> {
        let state = &mut ctx.accounts.platform_state;
        state.admin = ctx.accounts.admin.key();
        state.treasury = ctx.accounts.treasury.key();
        state.admin_fee_bps = admin_fee_bps;
        state.authority = ctx.accounts.authority.key();
        Ok(())
    }

    pub fn update_platform_fee(ctx: Context<UpdatePlatform>, new_fee_bps: u16) -> Result<()> {
        let state = &mut ctx.accounts.platform_state;
        require!(ctx.accounts.admin.key() == state.admin, ShellffError::Unauthorized);
        state.admin_fee_bps = new_fee_bps;
        Ok(())
    }

    // --- ROYALTY ENGINE ---

    pub fn register_album(
        ctx: Context<RegisterAlbum>, 
        album_id: String, 
        splits: Vec<RoyaltySplit>
    ) -> Result<()> {
        let album = &mut ctx.accounts.album_account;
        
        // Validation: Splits must equal 10000 bps (100%)
        let total_share: u16 = splits.iter().map(|s| s.share_bps).sum();
        require!(total_share == 10000, ShellffError::InvalidSplitTotal);
        require!(splits.len() <= 10, ShellffError::TooManySplits);

        album.creator = ctx.accounts.creator.key();
        album.album_id = album_id;
        album.splits = splits;
        album.bump = ctx.bumps.album_account;
        
        Ok(())
    }

    // Note: Actual distribution is often handled via backend iteration triggering 
    // transfers due to Solana transaction size limits, but this struct allows 
    // the backend to verify the immutable on-chain truth of splits.

    // --- VENTURE CAPITAL & YIELD ---

    pub fn create_venture(
        ctx: Context<CreateVenture>,
        venture_id: String,
        total_keys: u64,
        price_per_key: u64,
    ) -> Result<()> {
        let venture = &mut ctx.accounts.venture_account;
        
        venture.creator = ctx.accounts.creator.key();
        venture.venture_id = venture_id;
        venture.total_keys = total_keys;
        venture.keys_sold = 0;
        venture.price_per_key = price_per_key;
        venture.revenue_vault = ctx.accounts.revenue_vault.key();
        venture.acc_yield_per_share = 0;
        venture.bump = ctx.bumps.venture_account;

        Ok(())
    }

    pub fn back_venture(ctx: Context<BackVenture>, quantity: u64) -> Result<()> {
        let venture = &mut ctx.accounts.venture_account;
        let key_account = &mut ctx.accounts.key_account;
        
        // 1. Checks
        require!(venture.keys_sold + quantity <= venture.total_keys, ShellffError::VentureSoldOut);
        
        // 2. Transfer Funds (Payment for Keys)
        let total_cost = venture.price_per_key.checked_mul(quantity).ok_or(ShellffError::MathOverflow)?;
        
        let cpi_accounts = Transfer {
            from: ctx.accounts.backer_payment_account.to_account_info(),
            to: ctx.accounts.revenue_vault.to_account_info(), // Funds go to escrow
            authority: ctx.accounts.backer.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts);
        token::transfer(cpi_ctx, total_cost)?;

        // 3. Update Global State
        venture.keys_sold += quantity;

        // 4. Update User State (Reward Debt)
        // If existing user, we need to settle previous rewards or calculate debt for new keys.
        // Simplified: New keys don't get past rewards.
        // Formula: debt = quantity * acc_yield_per_share
        let additional_debt = (quantity as u128)
            .checked_mul(venture.acc_yield_per_share)
            .ok_or(ShellffError::MathOverflow)?;
        
        // If this is a new account, init; else update
        if key_account.quantity == 0 {
            key_account.backer = ctx.accounts.backer.key();
            key_account.venture = venture.key();
            key_account.bump = ctx.bumps.key_account;
        }

        key_account.quantity = key_account.quantity.checked_add(quantity).ok_or(ShellffError::MathOverflow)?;
        key_account.reward_debt = key_account.reward_debt.checked_add(additional_debt).ok_or(ShellffError::MathOverflow)?;

        Ok(())
    }

    pub fn inject_yield(ctx: Context<InjectYield>, amount: u64) -> Result<()> {
        let venture = &mut ctx.accounts.venture_account;

        require!(venture.keys_sold > 0, ShellffError::NoBackers);

        // 1. Transfer Yield into Vault
        let cpi_accounts = Transfer {
            from: ctx.accounts.source_payment_account.to_account_info(),
            to: ctx.accounts.revenue_vault.to_account_info(),
            authority: ctx.accounts.injector.to_account_info(),
        };
        let cpi_ctx = CpiContext::new(ctx.accounts.token_program.to_account_info(), cpi_accounts);
        token::transfer(cpi_ctx, amount)?;

        // 2. Update Accumulator
        // Precision handling: Shift amount by 1e12 to handle dust
        let precision = 1_000_000_000_000u128;
        let share = (amount as u128)
            .checked_mul(precision)
            .ok_or(ShellffError::MathOverflow)?
            .checked_div(venture.keys_sold as u128)
            .ok_or(ShellffError::MathOverflow)?;

        venture.acc_yield_per_share = venture.acc_yield_per_share
            .checked_add(share)
            .ok_or(ShellffError::MathOverflow)?;

        Ok(())
    }

    pub fn claim_yield(ctx: Context<ClaimYield>) -> Result<()> {
        let venture = &mut ctx.accounts.venture_account;
        let key_account = &mut ctx.accounts.key_account;

        require!(key_account.quantity > 0, ShellffError::NoKeysOwned);

        // 1. Calculate Pending
        // pending = (quantity * acc_yield) - reward_debt
        let accumulated = (key_account.quantity as u128)
            .checked_mul(venture.acc_yield_per_share)
            .ok_or(ShellffError::MathOverflow)?;
        
        let pending = accumulated
            .checked_sub(key_account.reward_debt)
            .ok_or(ShellffError::MathOverflow)?;

        // Convert back from precision
        let precision = 1_000_000_000_000u128;
        let payout_amount = (pending.checked_div(precision).ok_or(ShellffError::MathOverflow)?) as u64;

        require!(payout_amount > 0, ShellffError::NoYieldToClaim);

        // 2. Transfer
        let bump = venture.bump;
        let seeds = &[
            b"venture".as_ref(),
            venture.venture_id.as_bytes(),
            &[bump],
        ];
        let signer = &[&seeds[..]];

        let cpi_accounts = Transfer {
            from: ctx.accounts.revenue_vault.to_account_info(),
            to: ctx.accounts.backer_account.to_account_info(),
            authority: ctx.accounts.venture_account.to_account_info(), // Vault owned by venture PDA? Or separate. Assuming PDA signs.
        };
        // NOTE: In this design, revenue_vault is a TokenAccount. Its authority should be the Venture PDA.
        let cpi_ctx = CpiContext::new_with_signer(ctx.accounts.token_program.to_account_info(), cpi_accounts, signer);
        token::transfer(cpi_ctx, payout_amount)?;

        // 3. Update Debt
        // We reset debt to current accumulation so they can't claim this range again
        key_account.reward_debt = accumulated;

        Ok(())
    }
}

// --- DATA STRUCTURES ---

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug)]
pub struct RoyaltySplit {
    pub recipient: Pubkey,
    pub share_bps: u16, // Basis points (100 = 1%)
    pub role: u8, // 0 = Primary, 1 = Featured, 2 = Producer
}

#[account]
pub struct PlatformState {
    pub admin: Pubkey,
    pub treasury: Pubkey,
    pub admin_fee_bps: u16,
    pub authority: Pubkey,
}

#[account]
pub struct Album {
    pub creator: Pubkey,
    pub album_id: String, // Matches backend ID (e.g. "a1")
    pub splits: Vec<RoyaltySplit>,
    pub bump: u8,
}

#[account]
pub struct Venture {
    pub creator: Pubkey,
    pub venture_id: String,
    pub total_keys: u64,
    pub keys_sold: u64,
    pub price_per_key: u64,
    pub revenue_vault: Pubkey, // Token Account holding funds
    pub acc_yield_per_share: u128, // Precision accumulator
    pub bump: u8,
}

#[account]
pub struct ProjectKey {
    pub backer: Pubkey,
    pub venture: Pubkey,
    pub quantity: u64,
    pub reward_debt: u128,
    pub bump: u8,
}

// --- CONTEXTS ---

#[derive(Accounts)]
pub struct InitializePlatform<'info> {
    #[account(init, payer = admin, space = 8 + 32 + 32 + 2 + 32)]
    pub platform_state: Account<'info, PlatformState>,
    #[account(mut)]
    pub admin: Signer<'info>,
    /// CHECK: Safe
    pub treasury: AccountInfo<'info>,
    /// CHECK: Safe
    pub authority: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdatePlatform<'info> {
    #[account(mut)]
    pub platform_state: Account<'info, PlatformState>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(album_id: String)]
pub struct RegisterAlbum<'info> {
    #[account(
        init,
        payer = creator,
        space = 8 + 32 + 32 + 4 + (10 * (32 + 2 + 1)) + 1, // Space for Vec<RoyaltySplit>
        seeds = [b"album", album_id.as_bytes()],
        bump
    )]
    pub album_account: Account<'info, Album>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(venture_id: String)]
pub struct CreateVenture<'info> {
    #[account(
        init, 
        payer = creator,
        space = 8 + 32 + 32 + 8 + 8 + 8 + 32 + 16 + 1,
        seeds = [b"venture", venture_id.as_bytes()],
        bump
    )]
    pub venture_account: Account<'info, Venture>,
    /// CHECK: This is the token account that will hold funds. Should be init outside or inside via token program.
    #[account(mut)]
    pub revenue_vault: Account<'info, TokenAccount>, 
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct BackVenture<'info> {
    #[account(mut)]
    pub venture_account: Account<'info, Venture>,
    #[account(
        init_if_needed,
        payer = backer,
        space = 8 + 32 + 32 + 8 + 16 + 1,
        seeds = [b"key", venture_account.key().as_ref(), backer.key().as_ref()],
        bump
    )]
    pub key_account: Account<'info, ProjectKey>,
    #[account(mut)]
    pub backer: Signer<'info>,
    #[account(mut)]
    pub backer_payment_account: Account<'info, TokenAccount>,
    #[account(mut)]
    pub revenue_vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct InjectYield<'info> {
    #[account(mut)]
    pub venture_account: Account<'info, Venture>,
    #[account(mut)]
    pub revenue_vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub source_payment_account: Account<'info, TokenAccount>,
    pub injector: Signer<'info>, // Can be creator or admin automation
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct ClaimYield<'info> {
    #[account(mut)]
    pub venture_account: Account<'info, Venture>,
    #[account(
        mut,
        seeds = [b"key", venture_account.key().as_ref(), backer.key().as_ref()],
        bump = key_account.bump
    )]
    pub key_account: Account<'info, ProjectKey>,
    #[account(mut)]
    pub revenue_vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub backer_account: Account<'info, TokenAccount>,
    pub backer: Signer<'info>,
    pub token_program: Program<'info, Token>,
}

// --- ERRORS ---

#[error_code]
pub enum ShellffError {
    #[msg("Unauthorized access")]
    Unauthorized,
    #[msg("Royalty splits must total 100%")]
    InvalidSplitTotal,
    #[msg("Too many split recipients")]
    TooManySplits,
    #[msg("Venture is sold out")]
    VentureSoldOut,
    #[msg("Math Overflow")]
    MathOverflow,
    #[msg("No backers to inject yield to")]
    NoBackers,
    #[msg("You do not own any keys")]
    NoKeysOwned,
    #[msg("No yield available to claim")]
    NoYieldToClaim,
}
