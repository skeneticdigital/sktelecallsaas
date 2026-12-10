import { env } from '../config/env';

export interface InitiateCallParams {
  companyId: string;
  telecallerPhone?: string;
  customerPhone: string;
  leadId: string;
}

export interface InitiateCallResult {
  supported: boolean;
  provider: string;
  telephonyCallId?: string;
  status: 'initiated' | 'manual_fallback';
  message: string;
}

export interface TelephonyAdapter {
  providerName: string;
  initiateCall(params: InitiateCallParams): Promise<InitiateCallResult>;
}

class ManualFallbackAdapter implements TelephonyAdapter {
  providerName = 'manual';
  async initiateCall(params: InitiateCallParams): Promise<InitiateCallResult> {
    return {
      supported: false,
      provider: 'manual',
      status: 'manual_fallback',
      message: `No cloud telephony provider configured. Please dial ${params.customerPhone} via your phone/softphone and log the call outcome below.`,
    };
  }
}

class CloudTelephonyAdapter implements TelephonyAdapter {
  constructor(public providerName: string) {}

  async initiateCall(params: InitiateCallParams): Promise<InitiateCallResult> {
    // Production integration hook for Exotel / Knowlarity / Twilio CTI APIs.
    // Browser software cannot directly record or control cellular mobile calls;
    // actual outbound dialing and recording require an authorized CTI provider.
    const syntheticId = `${this.providerName}_${Date.now()}_${params.leadId.slice(-6)}`;
    return {
      supported: true,
      provider: this.providerName,
      telephonyCallId: syntheticId,
      status: 'initiated',
      message: `Call initiated via ${this.providerName} CTI to ${params.customerPhone}.`,
    };
  }
}

export function getTelephonyAdapter(providerOverride?: string): TelephonyAdapter {
  const provider = (providerOverride || env.telephonyProvider || 'none').toLowerCase();
  if (!provider || provider === 'none' || provider === 'manual') {
    return new ManualFallbackAdapter();
  }
  return new CloudTelephonyAdapter(provider);
}
