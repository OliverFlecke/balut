// Dice rattle: short filtered noise clicks, synthesised so no audio asset is needed.
// Returns a stop function. Browsers only allow audio after a user gesture; a roll
// is always started by a click, so the context can start here.
let audio: AudioContext | undefined;

export function playDiceRattle(): () => void {
	audio ??= new AudioContext();
	const ctx = audio;
	void ctx.resume();
	const id = setInterval(() => {
		const len = Math.floor(ctx.sampleRate * 0.03);
		const buf = ctx.createBuffer(1, len, ctx.sampleRate);
		const data = buf.getChannelData(0);
		for (let i = 0; i < len; i++) {
			data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
		}
		const src = ctx.createBufferSource();
		const filter = ctx.createBiquadFilter();
		filter.type = "bandpass";
		filter.frequency.value = 1500 + Math.random() * 2000;
		const gain = ctx.createGain();
		gain.gain.value = 0.3 + Math.random() * 0.3;
		src.buffer = buf;
		src.connect(filter).connect(gain).connect(ctx.destination);
		src.start();
	}, 70);
	return () => clearInterval(id);
}
