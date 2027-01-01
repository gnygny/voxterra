import type { MidiDeviceSummary } from '../types/audio';

export interface MidiCallbacks {
  onNoteOn: (note: number, velocity: number) => void;
  onNoteOff: (note: number) => void;
  onCC?: (cc: number, value: number) => void;
  onDevicesChange?: (devices: MidiDeviceSummary[]) => void;
}

class MidiService {
  private access: MIDIAccess | null = null;
  private callbacks: MidiCallbacks | null = null;
  public supported = typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';

  public async connect(callbacks: MidiCallbacks): Promise<{ ok: boolean; devices: MidiDeviceSummary[]; error?: string }> {
    this.callbacks = callbacks;
    if (!this.supported) {
      return { ok: false, devices: [], error: 'Web MIDI is not supported in this browser.' };
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      const bindInputs = () => {
        if (!this.access) return [];
        const devices: MidiDeviceSummary[] = [];
        this.access.inputs.forEach((input) => {
          devices.push({
            id: input.id,
            name: input.name || 'MIDI Input',
            manufacturer: input.manufacturer || 'Generic',
            state: input.state,
          });
          input.onmidimessage = (event) => this.handleMessage(event);
        });
        this.callbacks?.onDevicesChange?.(devices);
        return devices;
      };
      this.access.onstatechange = () => bindInputs();
      const devices = bindInputs();
      return { ok: true, devices };
    } catch {
      return { ok: false, devices: [], error: 'MIDI permission denied or no interface available.' };
    }
  }

  private handleMessage(event: MIDIMessageEvent) {
    if (!event.data || event.data.length < 2) return;
    const status = event.data[0] & 0xf0;
    const d1 = event.data[1];
    const d2 = event.data[2] ?? 0;

    if (status === 0x90 && d2 > 0) {
      this.callbacks?.onNoteOn(d1, d2 / 127);
    } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
      this.callbacks?.onNoteOff(d1);
    } else if (status === 0xb0) {
      this.callbacks?.onCC?.(d1, d2 / 127);
    }
  }

  public disconnect() {
    if (this.access) {
      this.access.inputs.forEach((input) => {
        input.onmidimessage = null;
      });
    }
    this.callbacks = null;
  }
}

export const midiService = new MidiService();
