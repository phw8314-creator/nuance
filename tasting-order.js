(() => {
 const order = document.querySelector('.tasting-order-controls');
 const quantityLabel = order.querySelector('[data-quantity]');
 const total = order.querySelector('output');
 const minus = order.querySelector('[data-action="minus"]');
 const plus = order.querySelector('[data-action="plus"]');
 const status = order.querySelector('[role="status"]');
 const unitPrice = Number(order.dataset.unitPrice);
 const formatter = new Intl.NumberFormat('ko-KR');
 const unit = order.dataset.quantityUnit || '세트';
 const maxQuantity = 99;
 let quantity = 1;
 let cart = 0;

 function updateQuantity(change) {
  quantity = Math.max(1, Math.min(maxQuantity, quantity + change));
  quantityLabel.textContent = quantity;
  total.textContent = formatter.format(quantity * unitPrice) + '원';
  minus.disabled = quantity === 1;
  plus.disabled = quantity === maxQuantity;
 }

 order.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  switch (button?.dataset.action) {
   case 'minus': updateQuantity(-1); break;
   case 'plus': updateQuantity(1); break;
   case 'buy':
    status.textContent = `${quantity}${unit} · ${total.textContent}. 결제 서비스 연결 전입니다.`;
    break;
   case 'cart':
    cart += quantity;
    status.textContent = `이 페이지의 장바구니에 담았어요. 총 ${cart}${unit}.`;
    break;
   case 'favorite': {
    const favorite = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(favorite));
    status.textContent = favorite ? '이 페이지에서 찜했어요.' : '찜을 해제했어요.';
    break;
   }
   case 'login': status.textContent = '로그인 서비스 연결 전입니다.'; break;
   case 'reviews': status.textContent = '리뷰 서비스 연결 전입니다.'; break;
  }
 });
})();
