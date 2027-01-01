# @dg-design/toolkit

## 0.1.0

### Minor Changes

- 132cdf1: 첫 배포. 한글 처리 함수를 `@dg-design/toolkit/hangul`로 낸다. 런타임 의존성이 없고 서버에서도 돈다
  
  - 검색 `matches`: 초성, 덜 친 글자, 한/영을 잘못 놓고 친 말을 찾는다
  - 조사 `josa`, `pickJosa`, `hasBatchim`: 숫자와 영어, 괄호로 끝나는 말도 다룬다
  - 낱자와 자판 `getChoseong`, `disassemble`, `assemble`, `qwertyToHangul`, `hangulToQwerty`
  - 수 읽기 `readNumber`, `readAmount`, `mixNumber`, `readCount`, `readOrder`, `readDays`
  - 표준 발음 `pronounce`, 로마자 표기 `romanize`. 사전이 있어야 아는 소리는 다루지 않는다(README에 목록)
