/** 한글을 조합하는 중의 키인지. Safari는 조합을 끝내는 키를 isComposing=false로 보내 keyCode 229까지 본다. */
export const isComposing = (event: KeyboardEvent): boolean => event.isComposing || event.keyCode === 229;
