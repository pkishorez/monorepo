const FINE = '(hover: hover) and (pointer: fine)';
const COARSE = '(any-pointer: coarse)';

/**
 * Marks `<html>` with `data-keyboard` and `data-touch` before the first
 * paint, so CSS shows the right hints without a flash, and keeps
 * `data-input` on the input last used: `touch` (a pen too), `mouse` or
 * `keys`. In a field, a character typed is not the keys, as an on-screen
 * keyboard types there too; a chord with Cmd, Ctrl or Alt, or a key that
 * names itself, such as Escape, Tab or an arrow, is. Backspace and Enter
 * are left as typing, as are the keys an on-screen keyboard sends while it
 * composes. CSS draws no focus ring while it is `touch`. Inline it in the
 * document's head.
 */
export const DEVICE_SCRIPT = `(()=>{const h=document.documentElement,f=matchMedia('${FINE}').matches,c=matchMedia('${COARSE}').matches||navigator.maxTouchPoints>0;if(f&&!c)h.dataset.keyboard='';if(c)h.dataset.touch='';if(c)h.dataset.input='touch';addEventListener('pointerdown',e=>{h.dataset.input=e.pointerType==='mouse'?'mouse':'touch';if(e.pointerType==='touch'||e.pointerType==='pen'){h.dataset.touch='';delete h.dataset.keyboard}},true);addEventListener('keydown',e=>{const t=e.target,typed=t instanceof HTMLElement&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));if(!typed||e.metaKey||e.ctrlKey||e.altKey||(e.key.length>1&&!/^(Unidentified|Process|Dead|Backspace|Enter|Shift|CapsLock)$/.test(e.key)))h.dataset.input='keys'},true)})()`;
