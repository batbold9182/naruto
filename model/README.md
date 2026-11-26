# model — sign recognition training

Python side: data capture, fine-tuning, and ONNX export. See DESIGN.md §4.

## Setup

```powershell
cd model
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Layout (planned)

```
model/
  data/          captured images, one folder per sign + none/   (git-ignored)
  runs/          training outputs                                (git-ignored)
  export/        final .onnx copied to frontend/public/models/
```

Class order must match `SIGNS` in `shared/src/data/signs.ts`, plus `none`.
