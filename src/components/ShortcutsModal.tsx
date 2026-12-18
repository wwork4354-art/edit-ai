import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { key: 'Space', desc: 'Play / Pause preview' },
  { key: 'K', desc: 'Add / Remove keyframe at playhead' },
  { key: 'S', desc: 'Split clip at playhead' },
  { key: 'Delete / Backspace', desc: 'Delete selected clip' },
  { key: 'Ctrl / Cmd + Z', desc: 'Undo last action' },
  { key: 'Ctrl / Cmd + Y', desc: 'Redo action' },
  { key: 'Ctrl / Cmd + D', desc: 'Duplicate selected clip' },
  { key: 'Left / Right Arrow', desc: 'Step 1 frame back / forward' },
  { key: 'M', desc: 'Toggle master mute' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-[#1A1A20] border border-[#2F2F3A] rounded-xl shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#282832] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#00E5D4]" />
            <h3 className="text-sm font-semibold text-white">Keyboard Shortcuts</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#8F94A3] hover:text-white hover:bg-[#282832] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-2.5">
          {SHORTCUTS.map((item) => (
            <div key={item.key} className="flex items-center justify-between text-xs">
              <span className="text-[#C8CCD6]">{item.desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-[#262630] border border-[#363644] font-mono text-[11px] text-[#00E5D4]">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
