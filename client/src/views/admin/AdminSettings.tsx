
import React, { useState, useEffect } from 'react';
import { FeatureFlags, S2EConfig, AntiFraudConfig, BarcodeTier, CurrencyConfig, PaymentProvider, EmailConfig, TippingConfig } from '../../types';
import { adminService } from '../../services/adminService';
import { Tabs } from '../../components/Tabs';

// Sub-components
import { SystemFlags } from './settings/SystemFlags';
import { EconomyConfig } from './settings/EconomyConfig';
import { SecurityConfig } from './settings/SecurityConfig';
import { ContentConfig } from './settings/ContentConfig';
import { InfraConfig } from './settings/InfraConfig';
import { TaxonomyManager } from './settings/TaxonomyManager';

interface AdminSettingsProps {
    featureFlags: FeatureFlags;
    s2eConfig: S2EConfig;
    antiFraudConfig: AntiFraudConfig;
    barcodeTiers: BarcodeTier[];
    codeConfig: { permittedChars: string };
    currencies: CurrencyConfig[];
    paymentProviders: PaymentProvider[];
    emailConfig: EmailConfig;
    onNotify: (type: 'success' | 'error', msg: string) => void;
}

export const AdminSettings: React.FC<AdminSettingsProps> = (props) => {
    const [activeTab, setActiveTab] = useState('general');
    const [flags, setFlags] = useState<FeatureFlags>(props.featureFlags || { promotion_payment_source: 'purchases' } as any);
    const [antiFraud, setAntiFraud] = useState<AntiFraudConfig>(props.antiFraudConfig || {
        minStreamDuration: 30,
        maxSameTrackVelocity: 50,
        maxConcurrentStreams: 1,
        blockedIps: []
    });
    const [s2e, setS2e] = useState<S2EConfig>(props.s2eConfig || {
        enabled: true,
        ratePerStream: 0.1,
        creatorRatePerStream: 0.1,
        adminFeePercent: 10,
        dailyCap: 100,
        minDuration: 30,
        albumFee: 4.99,
        singleFee: 1.99,
        audiobookFee: 9.99,
        movieFee: 14.99
    });
    const [codeConf, setCodeConf] = useState(props.codeConfig || { permittedChars: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' });
    const [payProvs, setPayProvs] = useState<PaymentProvider[]>(Array.isArray(props.paymentProviders) ? props.paymentProviders : []);
    const [email, setEmail] = useState<EmailConfig>(props.emailConfig || {
        smtpHost: '',
        smtpPort: 587,
        smtpUser: '',
        smtpPass: '',
        fromEmail: '',
        secure: false
    });
    const [tipping, setTipping] = useState<TippingConfig>({
        enabled: true,
        allowShc: true,
        allowFiat: true,
        allowCrossBorder: true,
        fiatFeePercent: 5
    });

    useEffect(() => {
        if (props.featureFlags) setFlags(props.featureFlags);
        if (props.antiFraudConfig) setAntiFraud(props.antiFraudConfig);
        if (props.s2eConfig) setS2e(props.s2eConfig);
        if (props.codeConfig) setCodeConf(props.codeConfig);
        if (Array.isArray(props.paymentProviders)) setPayProvs(props.paymentProviders);
        if (props.emailConfig) setEmail(props.emailConfig);
        
        adminService.getSystemConfig().then(c => {
             if (c.tippingConfig) setTipping(c.tippingConfig);
        });
    }, [props]);

    const saveFlags = async () => {
        try {
            await adminService.updateSystemConfig({ featureFlags: flags });
            props.onNotify('success', 'Feature flags updated.');
        } catch (e) { props.onNotify('error', 'Failed to save flags.'); }
    };

    const saveAntiFraud = async () => {
        try {
            await adminService.updateSystemConfig({ antiFraudConfig: antiFraud });
            props.onNotify('success', 'Anti-fraud updated.');
        } catch (e) { props.onNotify('error', 'Failed.'); }
    };

    const saveS2e = async () => {
        try {
            await adminService.updateSystemConfig({ s2eConfig: s2e });
            props.onNotify('success', 'S2E Economics updated.');
        } catch (e) { props.onNotify('error', 'Failed.'); }
    };

    const saveCode = async () => {
        try {
            await adminService.updateSystemConfig({ codeConfig: codeConf });
            props.onNotify('success', 'Barcode config updated.');
        } catch (e) { props.onNotify('error', 'Failed.'); }
    };

    const saveEmail = async () => {
        try {
            await adminService.updateSystemConfig({ emailConfig: email } as any);
            props.onNotify('success', 'Email settings updated.');
        } catch (e) { props.onNotify('error', 'Failed.'); }
    };
    
    const saveTipping = async () => {
        try {
            await adminService.updateSystemConfig({ tippingConfig: tipping });
            props.onNotify('success', 'Tipping logic updated.');
        } catch (e) { props.onNotify('error', 'Failed.'); }
    };
    
    const savePaymentProviders = async () => {
        try {
            await adminService.updatePaymentProviders(payProvs);
            props.onNotify('success', 'Payment gateways updated.');
        } catch (e) { props.onNotify('error', 'Failed.'); }
    };

    return (
        <div className="space-y-6 animate-fade-in pb-20">
             <Tabs 
                activeTab={activeTab}
                onChange={setActiveTab}
                tabs={[
                    { id: 'general', label: 'General' },
                    { id: 'taxonomy', label: 'Taxonomy' },
                    { id: 'infra', label: 'Infrastructure' }
                ]}
            />

            {activeTab === 'general' && (
                <div className="space-y-8">
                    <SystemFlags flags={flags} setFlags={setFlags} onSave={saveFlags} />
                    <EconomyConfig 
                        s2e={s2e} setS2e={setS2e} onSaveS2e={saveS2e}
                        tipping={tipping} setTipping={setTipping} onSaveTipping={saveTipping}
                    />
                    <ContentConfig 
                        flags={flags} setFlags={setFlags} onSaveFlags={saveFlags}
                        codeConf={codeConf} setCodeConf={setCodeConf} onSaveCode={saveCode}
                    />
                    <SecurityConfig antiFraud={antiFraud} setAntiFraud={setAntiFraud} onSave={saveAntiFraud} />
                </div>
            )}

            {activeTab === 'taxonomy' && (
                <TaxonomyManager onNotify={props.onNotify} />
            )}

            {activeTab === 'infra' && (
                <InfraConfig 
                    email={email} setEmail={setEmail} onSaveEmail={saveEmail}
                    payProvs={payProvs} setPayProvs={setPayProvs} onSavePayments={savePaymentProviders}
                    onNotify={props.onNotify}
                />
            )}
        </div>
    );
};
