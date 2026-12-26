// Card form for the simulated payment. Nothing is charged; the server
// keeps only the last 4 digits.
export default function PaymentFields({ card, setCard }) {
  const set = (k) => (e) => {
    let val = e.target.value;
    if (k === 'cardNumber') val = val.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
    if (k === 'expiry') val = val.replace(/\D/g, '').slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2');
    if (k === 'cvc') val = val.replace(/\D/g, '').slice(0, 3);
    setCard({ ...card, [k]: val });
  };
  return (
    <div className="payment">
      <label>Name on card<input value={card.cardHolder} onChange={set('cardHolder')} required autoComplete="cc-name" /></label>
      <label>Card number<input value={card.cardNumber} onChange={set('cardNumber')} inputMode="numeric" placeholder="4242 4242 4242 4242" required autoComplete="cc-number" /></label>
      <div className="two">
        <label>Expiry<input value={card.expiry} onChange={set('expiry')} placeholder="MM/YY" required autoComplete="cc-exp" /></label>
        <label>CVC<input value={card.cvc} onChange={set('cvc')} inputMode="numeric" placeholder="123" required autoComplete="cc-csc" /></label>
      </div>
      <p className="hint">Demo payment – no money is charged. Test card: 4242 4242 4242 4242 (works), 4000 0000 0000 0002 (declined).</p>
    </div>
  );
}
