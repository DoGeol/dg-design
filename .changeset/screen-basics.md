---
"@dg-design/tokens": minor
"@dg-design/react": minor
---

모바일 밀도의 크기를 맞추고, 두 칸 폼과 고대비 모드를 고쳤다.

- **모바일 밀도에서 입력이 56px에서 44px로 줄고 버튼은 40px에서 44px로 커진다.** `xsmall`·`small`·`medium` 입력(TextField·TextArea·Select·MultiSelect·DatePicker·NumberField·TimeField·ColorField)과 `medium` 크기의 Button·ToggleGroup·칸 고르기가 44이고, `large`는 모두 52다. 입력 모서리는 14에서 12가 됐다. 한 줄에 놓으려고 `--dds-size-field-height`를 덮어쓴 곳이 있으면 지운다.
- `Field`를 `1fr 1fr` 격자에 두면 입력이 줄지 않고 칸을 밀어내던 것을 고쳤다.
- 고대비 모드(`forced-colors`)에서 구분선이 사라지고, 켜진 필터와 꺼진 필터가 똑같아 보이고, Alert·Badge·Chip·Tooltip의 경계와 입력 포커스가 보이지 않던 것을 고쳤다.
