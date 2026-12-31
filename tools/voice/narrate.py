"""Records the film's voices as one sound file that runs alongside the film.

Needs: pip install kokoro-onnx soundfile numpy, ffmpeg, and the two Kokoro model files
(kokoro-v1.0.onnx, voices-v1.0.bin) in the folder named by KOKORO.
Run from the project folder: python tools/voice/narrate.py
The words come from src/film/data.ts, so change a caption there and run this again.
"""
import json, os, re, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parents[2]
MODEL = Path(os.environ.get('KOKORO', '/home/user/voice/model'))
# voice, speed
CAST = {'narrator': ('af_heart', 1.0), 'axmed': ('am_michael', 1.0), 'hodan': ('af_bella', 1.0), 'cabdi': ('am_fenrir', 1.0), 'sahra': ('bf_emma', 1.0), 'yuusuf': ('am_puck', 1.0)}
# How the names sound. An English voice would guess them wrongly.
NAMES = {
    'Axmed’s': 'ˈɑhmɛdz', 'Axmed': 'ˈɑhmɛd', 'Hodan’s': 'hˈoʊdɑnz', 'Hodan': 'hˈoʊdɑn', 'Cabdi': 'ˈɑbdi', 'Sahra': 'sˈɑhɹɑ', 'Yuusuf': 'jˈusuf',
    'EVC Plus': 'ˌiːvˌiːsˈiː plˈʌs', 'eDahab': 'ˌiːdəhˈɑb', 'ZAAD': 'zˈɑːd', 'SAHAL': 'sˈɑhɑl', 'Premier Wallet': 'pɹəmˈɪɹ wˈɑlɪt', 'Premier Bank': 'pɹəmˈɪɹ bˈæŋk',
    'Jeeb': 'dʒˈeɪb', 'eBesa': 'ˌiːbˈɛsɑ', 'Hormuud': 'hɔːɹmˈuːd', 'Somtel': 'sˈoʊmtɛl', 'Telesom': 'tˈɛləsoʊm', 'Golis': 'ɡˈoʊlɪs', 'Somnet': 'sˈoʊmnɛt',
    'USSD': 'jˌuːˌɛsˌɛsdˈiː', 'OneTap': 'wˈʌntæp', 'Somali': 'səmˈɑːli',
}
RATE = 24000
FPS = 25

def money(m):
    whole, cents = m.group(1), m.group(2)
    return f'{whole} dollars' + (f' {int(cents)}' if cents and int(cents) else '')

def main():
    lines = json.loads(subprocess.run(['node', '--experimental-strip-types', '--no-warnings', str(ROOT / 'tools/voice/lines.mjs')], check=True, capture_output=True, text=True, encoding='utf-8').stdout)
    k = Kokoro(str(MODEL / 'kokoro-v1.0.onnx'), str(MODEL / 'voices-v1.0.bin'))
    names = re.compile('(' + '|'.join(re.escape(n) for n in sorted(NAMES, key=len, reverse=True)) + ')')

    def sounds(text):
        out = ''
        for part in names.split(re.sub(r'\$(\d+)(?:\.(\d\d))?', money, text)):
            if part in NAMES: out += NAMES[part]
            elif part.strip():
                p = k.tokenizer.phonemize(part.strip(), 'en-us').strip()
                out += (' ' if part[0] == ' ' else '') + p + (' ' if part[-1] == ' ' else '')
            else: out += part
        return re.sub(r'\s+', ' ', out).strip()

    end = max(l['to'] for l in lines)
    track, out, bad = np.zeros(int(end * RATE), np.float32), [], 0
    for l in lines:
        voice, speed = CAST[l['by']]
        room = l['to'] - l['from'] - 0.2
        ph = sounds(l['say'])
        for _ in range(5):
            a, _r = k.create(ph, voice=voice, speed=speed, is_phonemes=True)
            loud = np.where(np.abs(a) > 0.012)[0]
            a = a[max(0, loud[0] - 500):loud[-1] + 1500].astype(np.float32)
            if len(a) / RATE <= room or speed >= 1.15: break
            speed = min(1.15, speed * 1.04)
        secs = len(a) / RATE
        a *= 0.1 / (np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)) + 1e-9)
        a[-1200:] *= np.linspace(1, 0, 1200)
        flag = '' if secs <= room + 0.1 else '   <-- TOO LONG'
        bad += bool(flag)
        print(f"{l['from']:6.1f} {secs:5.2f}/{room:4.1f} x{speed:.2f} {l['by']:8} {l['text']}{flag}")
        i = int((l['from'] + 0.1) * RATE)
        a = a[:len(track) - i]
        track[i:i + len(a)] += a
        item = {'at': round(l['from'] + 0.1, 3), 'seconds': round(secs, 2), 'by': l['by'], 'text': l['text']}
        if l['by'] != 'narrator':
            # How open and how round the mouth is, 25 times a second, 0 to 9.
            op, ro = '', ''
            step = RATE // FPS
            for n in range(0, len(a), step):
                w = a[n:n + step * 2]
                e = float(np.sqrt(np.mean(w ** 2)))
                sp = np.abs(np.fft.rfft(w * np.hanning(len(w))))
                f = np.fft.rfftfreq(len(w), 1 / RATE)
                band = (f > 200) & (f < 3500)
                c = float((sp[band] * f[band]).sum() / (sp[band].sum() + 1e-9))
                op += str(int(np.clip((e - 0.012) / 0.14, 0, 1) ** 0.7 * 9))
                ro += str(int(np.clip((1100 - c) / 600, 0, 1) * 9))
            item |= {'open': op, 'round': ro}
        out.append(item)
    if bad: sys.exit(f'{bad} lines do not fit. Shorten them in src/film/data.ts or give the scene more time.')
    peak = np.max(np.abs(track))
    track *= min(1, 0.95 / peak)
    folder = ROOT / 'src/assets/voice'
    folder.mkdir(parents=True, exist_ok=True)
    wav = Path('/tmp') / 'narration.wav'
    sf.write(wav, track, RATE)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-af', 'acompressor=threshold=-20dB:ratio=2.5:attack=8:release=160,loudnorm=I=-16:TP=-1.5:LRA=8', '-ar', str(RATE), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', str(folder / 'english.mp3')], check=True)
    (ROOT / 'src/film/voice.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('saved', (folder / 'english.mp3').stat().st_size // 1000, 'kB')

main()
