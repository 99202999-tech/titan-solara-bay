"""Small offline Piper wrapper. Use one ONNX thread and no download helpers."""
import json
from pathlib import Path
import numpy as np
import onnxruntime as rt
from piper_tts import PiperVoice, PiperConfig, SynthesisConfig


class Voice:
    def __init__(self, models, name, seed):
        key, _, speaker = name.partition(":")
        model = Path(models) / f"{key}-medium.onnx"
        config = json.loads(model.with_suffix(".onnx.json").read_text(encoding="utf-8"))
        self.speaker = config["speaker_id_map"][speaker] if speaker else None
        rt.disable_telemetry_events()
        rt.set_seed(seed)
        options = rt.SessionOptions()
        options.intra_op_num_threads = 1
        options.inter_op_num_threads = 1
        options.execution_mode = rt.ExecutionMode.ORT_SEQUENTIAL
        options.add_session_config_entry("session.intra_op.allow_spinning", "0")
        options.add_session_config_entry("session.inter_op.allow_spinning", "0")
        self.voice = PiperVoice(
            session=rt.InferenceSession(str(model), sess_options=options, providers=["CPUExecutionProvider"]),
            config=PiperConfig.from_dict(config),
        )
        self.rate = self.voice.config.sample_rate

    def phrases(self, text, length=1.0, noise=.5, weight=.333):
        config = SynthesisConfig(
            length_scale=length, noise_scale=noise, noise_w_scale=weight, speaker_id=self.speaker
        )
        return [
            np.int16(np.clip((c.audio_float_array * .81) * 32767, -32767, 32767))
            for c in self.voice.synthesize(text, syn_config=config)
        ]

    def read(self, text, length=1.0, noise=.5, weight=.333, override=None):
        return np.concatenate(self.phrases(override or text, length, noise, weight))
