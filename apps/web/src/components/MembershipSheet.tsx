import { allowanceText, type PlayAllowance } from '@partygame/shared';
import { Sheet } from './club/Sheet';
import { SupporterPanel } from './SupporterPanel';

export interface MembershipSheetProps {
  open: boolean;
  reason: 'quota' | 'hard_bot' | 'info';
  message?: string;
  allowance?: PlayAllowance;
  bind: () => void;
  onClose: () => void;
  onActivated: () => void;
}

export function MembershipSheet({
  open,
  reason,
  message,
  allowance,
  bind,
  onClose,
  onActivated,
}: MembershipSheetProps) {
  if (!open) return null;
  const title = reason === 'quota' ? '本桌免费额度已用完' : reason === 'hard_bot' ? '高手电脑陪练' : '桌友会员';
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="party-hint" role="status">
        {message ??
          (reason === 'hard_bot'
            ? '在座的任意一位桌友激活会员后，房主就能选择高手难度。'
            : allowanceText(allowance))}
      </p>
      <SupporterPanel
        inRoom
        bind={bind}
        onActivated={() => {
          onActivated();
          onClose();
        }}
      />
    </Sheet>
  );
}
