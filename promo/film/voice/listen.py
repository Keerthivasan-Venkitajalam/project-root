# python voice/listen.py <take.wav, 16 kHz>   Writes down what is heard and when, with wav2vec2 (facebook/wav2vec2-base-960h).
import json, os, platform, sys, wave
def no_wmi(*a): raise OSError('not asked')
platform._wmi_query = no_wmi   # On some computers this question to Windows never gets an answer.
os.environ['HF_HUB_OFFLINE'] = '1'
import numpy as np, torch
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
torch.set_num_threads(6)
n = os.environ.get('W2V', 'facebook/wav2vec2-base-960h'); pr, m = Wav2Vec2Processor.from_pretrained(n), Wav2Vec2ForCTC.from_pretrained(n).eval()
w = wave.open(sys.argv[1]); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
# Cut at the quietest moment near every 20 seconds, so that no word is cut in two.
env = np.convolve(np.abs(x), np.ones(3200) / 3200, 'same'); cuts = [0]
while len(x) - cuts[-1] > 25 * 16000: a = cuts[-1] + 15 * 16000; cuts.append(a + int(np.argmin(env[a:a + 8 * 16000])))
cuts.append(len(x)); words = []
for a, b in zip(cuts, cuts[1:]):
    p = pr(x[a:b], sampling_rate=16000, return_tensors='pt')
    with torch.no_grad(): ids = m(p.input_values).logits.argmax(-1)[0]
    o = pr.decode(ids, output_word_offsets=True)
    words += [(q['word'].lower(), round(a / 16000 + q['start_offset'] * .02, 2), round(a / 16000 + q['end_offset'] * .02, 2)) for q in o.word_offsets]
json.dump(words, open(sys.argv[1].replace('.wav', '.json'), 'w'))
line = ''
for i, (t, s, e) in enumerate(words):
    if i and s - words[i - 1][2] > .55: line += f'\n[{s:.1f}] '
    line += t + ' '
print(line)
