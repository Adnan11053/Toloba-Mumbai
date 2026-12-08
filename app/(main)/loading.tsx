export default function Loading() {
  return (
    <div aria-busy="true">
      <div className="sk" style={{ width: 90, height: 12, marginBottom: 10 }} />
      <div className="sk" style={{ width: 220, height: 24, marginBottom: 24 }} />
      <div className="stats">
        {[0, 1, 2, 3].map((i) => <div key={i} className="sk" style={{ height: 72, borderRadius: 12 }} />)}
      </div>
      <div className="sk" style={{ height: 44, marginBottom: 14 }} />
      <div className="list">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="item">
            <div className="item-main">
              <div className="sk" style={{ width: '55%', height: 14, marginBottom: 8 }} />
              <div className="sk" style={{ width: '30%', height: 11 }} />
            </div>
            <div className="sk" style={{ width: 120, height: 34 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
