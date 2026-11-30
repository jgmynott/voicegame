# eSpeak NG through ctypes (pip install espeakng-loader): phonemes and audio for a text.
import ctypes, espeakng_loader as E, wave, array
L = ctypes.cdll.LoadLibrary(E.get_library_path())
SR = L.espeak_Initialize(0x02, 0, E.get_data_path().encode(), 0)  # AUDIO_OUTPUT_SYNCHRONOUS
L.espeak_SetVoiceByName(b"en-us")
L.espeak_TextToPhonemes.restype = ctypes.c_char_p
L.espeak_TextToPhonemes.argtypes = [ctypes.POINTER(ctypes.c_char_p), ctypes.c_int, ctypes.c_int]
def phon(text, ipa=True):
    out = []; buf = ctypes.c_char_p(text.encode()); p = ctypes.pointer(buf)
    while buf.value:
        r = L.espeak_TextToPhonemes(p, 1, 0x02 if ipa else 0)
        if r: out.append(r.decode())
    return " ".join(out)
CB = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
_samples = array.array("h")
@CB
def _cb(wav, n, ev):
    if wav and n > 0: _samples.extend(wav[:n])
    return 0
L.espeak_SetSynthCallback(_cb)
L.espeak_Synth.argtypes = [ctypes.c_char_p, ctypes.c_size_t, ctypes.c_uint, ctypes.c_int, ctypes.c_uint, ctypes.c_uint, ctypes.c_void_p, ctypes.c_void_p]
def synth(text, rate=150):
    del _samples[:]
    L.espeak_SetParameter(1, rate, 0)
    t = text.encode() + b"\0"
    L.espeak_Synth(t, len(t), 0, 0, 0, 0, None, None)
    L.espeak_Synchronize()
    return array.array("h", _samples), SR
if __name__ == "__main__":  # quick check
    for t in ["tswore tahp", "pot roast", "its wore top", "uh steep", "pizza"]:
        print(t, "|", phon(t))
    s, sr = synth("its wore top"); print(len(s), sr)
