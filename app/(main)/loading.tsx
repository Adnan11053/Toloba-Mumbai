export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="sk" style={{ width: 80, height: 12, marginBottom: 10 }} />
      <div className="sk" style={{ width: 240, height: 26, marginBottom: 28 }} />
      <div className="kpis">
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="sk" style={{ height: 78, borderRadius: 14 }} />)}
      </div>
      <div className="dtable">
        <div className="toolbar"><div className="sk" style={{ height: 40, flex: 1 }} /></div>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="trow">
            <div className="c-m" style={{ display: 'block' }}>
              <div className="sk" style={{ width: '60%', height: 13, marginBottom: 8 }} />
              <div className="sk" style={{ width: '30%', height: 10 }} />
            </div>
            <div className="c-its"><div className="sk" style={{ width: 70, height: 12 }} /></div>
            <div className="c-tags"><div className="sk" style={{ width: 70, height: 20 }} /><div className="sk" style={{ width: 110, height: 20 }} /></div>
            <div className="c-p"><div className="sk" style={{ width: 40, height: 40 }} /></div>
            <div className="c-a"><div className="sk" style={{ width: 170, height: 32 }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
