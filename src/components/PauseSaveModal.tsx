import React, { useState } from 'react';
import { Download, Home, Play, Save, Trash2, Upload, X } from 'lucide-react';
import { exportSaveAsJson } from '../engine/storage';
import { GameState, SaveSlotMetadata } from '../types/game';

interface PauseSaveModalProps {
  state: GameState;
  saveSlots: SaveSlotMetadata[];
  onSaveSlot: (slotId: string, slotName: string) => void;
  onLoadSlot: (slotId: string) => void;
  onDeleteSlot: (slotId: string) => void;
  onReturnToTitle: () => void;
  onClose: () => void;
}

export const PauseSaveModal: React.FC<PauseSaveModalProps> = ({
  state,
  saveSlots,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onReturnToTitle,
  onClose,
}) => {
  const [slotName, setSlotName] = useState(`Day ${state.day} — ${state.parties[state.playerPartyId]?.shortName}`);

  const handleManualSave = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `slot_${Date.now()}`;
    onSaveSlot(id, slotName.trim() || `Save Day ${state.day}`);
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 flex items-center justify-center p-4">
      <div className="bg-slate-950 border border-slate-800 rounded-xl w-full max-w-3xl max-h-[86vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Game Menu & Save Manager</h2>
            <p className="text-xs text-slate-400">
              Autosave runs automatically after major political actions. Manage multiple manual save slots below.
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Save Form */}
          <form onSubmit={handleManualSave} className="flex flex-wrap gap-2.5 items-center bg-slate-900 p-4 rounded-xl border border-slate-800">
            <input
              type="text"
              value={slotName}
              onChange={(e) => setSlotName(e.target.value)}
              placeholder="Save slot name..."
              className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-lg bg-slate-950 border border-slate-700 text-white"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save to New Slot
            </button>
            <button
              type="button"
              onClick={() => exportSaveAsJson(state)}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          </form>

          {/* Existing Slots */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-400">Saved Games ({saveSlots.length})</h3>
            {saveSlots.length === 0 ? (
              <div className="p-4 rounded-lg bg-slate-900/50 border border-slate-800 text-xs text-slate-400">
                No saved slots yet.
              </div>
            ) : (
              <div className="space-y-2">
                {saveSlots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: slot.partyColor }} />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {slot.slotName} {slot.isAutosave ? '(Autosave)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {slot.partyName} · Day {slot.day} · {new Date(slot.savedAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => onLoadSlot(slot.slotId)}
                        className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Load
                      </button>
                      <button
                        onClick={() => onDeleteSlot(slot.slotId)}
                        className="p-1.5 rounded bg-slate-800 hover:bg-rose-900 text-slate-300 hover:text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Controls Summary */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 space-y-1.5">
            <div className="font-bold text-white">3D Navigation & Controls</div>
            <div>Movement: W / A / S / D or Arrow Keys · Hold Shift to Sprint or Boost VIP SUV</div>
            <div>Camera: Left-Click & Drag to Orbit · Mouse Wheel to Zoom</div>
            <div>VIP Convoy & Guard: Press F (or click VIP SUV) to Drive with 12 Police Cars; exit to gather Police Guard Ring</div>
            <div>Interact: Press E near glowing building/NPC beacons, or Click directly on buildings & War Room stations</div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <button
              onClick={onReturnToTitle}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-rose-950 border border-slate-700 text-xs font-semibold text-rose-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Return to Title Screen
            </button>
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Resume Game
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
