import React, { useMemo, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts'
import { Calculator, TrendingUp, RotateCcw } from 'lucide-react'

function num(v){ const n = typeof v === 'number' ? v : parseFloat((v ?? '').toString().replace(',', '.')); return isFinite(n) ? n : 0; }
function currency(n, currency='EUR'){ return new Intl.NumberFormat('fr-FR', {style:'currency', currency}).format(n||0) }
function pct(n){ return `${(n*100).toFixed(1)}%` }

function simulateCumulativeMargin({ months, monthlyChurn, pricePerCycle, cycleCOGS, shippingPerCycle, otherVarPerCycle, processingFeePct, refundRate, billingInterval }){
  const data=[]; const c=Math.min(Math.max(monthlyChurn,0),0.9999); const k=Math.max(1, Math.round(billingInterval));
  let customersAlive=1, cum=0;
  for(let m=1;m<=months;m++){
    if(m>1) customersAlive *= (1-c);
    let marginThisMonth=0; const isBilling = (m % k)===0;
    if(isBilling){
      const netRevenue = pricePerCycle * (1 - refundRate);
      const fees = netRevenue * processingFeePct;
      const variableCost = cycleCOGS + shippingPerCycle + otherVarPerCycle + fees;
      const grossMarginPerCycle = netRevenue - variableCost;
      marginThisMonth = customersAlive * grossMarginPerCycle;
    }
    cum += marginThisMonth;
    data.push({ month:m, customersAlive, margin:marginThisMonth, cum });
  }
  return data;
}

export default function App(){
  const [inputs, setInputs] = useState({
    currencyCode:'EUR',
    pricePerCycle:39,
    cycleCOGS:12,
    shippingPerCycle:3.5,
    otherVarPerCycle:1.5,
    processingFeePct:0.025,
    refundRate:0.03,
    billingInterval:1,
    monthlyChurn:0.12,
    targetPaybackMonths:3,
    assumedCAC:25,
    horizonMonths:24,
    discountRateMonthly:0
  })
  const handle=(k,v)=> setInputs(s=>({...s,[k]:v}))
  const reset=()=> setInputs({
    currencyCode:'EUR', pricePerCycle:39, cycleCOGS:12, shippingPerCycle:3.5, otherVarPerCycle:1.5,
    processingFeePct:0.025, refundRate:0.03, billingInterval:1, monthlyChurn:0.12, targetPaybackMonths:3,
    assumedCAC:25, horizonMonths:24, discountRateMonthly:0
  })

  const d = useMemo(()=>{
    const price=num(inputs.pricePerCycle), cogs=num(inputs.cycleCOGS), ship=num(inputs.shippingPerCycle), other=num(inputs.otherVarPerCycle);
    const processing=Math.max(0,Math.min(1,num(inputs.processingFeePct))), refunds=Math.max(0,Math.min(1,num(inputs.refundRate)));
    const churn=Math.max(0,Math.min(0.9999,num(inputs.monthlyChurn))), k=Math.max(1,Math.round(num(inputs.billingInterval)));
    const horizon=Math.max(1,Math.round(num(inputs.horizonMonths)));

    const netRevenue=price*(1-refunds), fees=netRevenue*processing, variableCost=cogs+ship+other+fees, marginPerCycle=netRevenue-variableCost;
    const marginPctOnRevenue=marginPerCycle/(price||1);

    const sim = simulateCumulativeMargin({ months:horizon, monthlyChurn:churn, pricePerCycle:price, cycleCOGS:cogs, shippingPerCycle:ship, otherVarPerCycle:other, processingFeePct:processing, refundRate:refunds, billingInterval:k });

    const r=1-churn;
    const ltvGrossMarginApprox = marginPerCycle * (Math.pow(r, k-1) / (1 - Math.pow(r, k)));

    const dr = Math.max(0, num(inputs.discountRateMonthly)); let npv=0;
    sim.forEach(row=>{ const t=row.month; npv += row.margin / Math.pow(1+dr, t) })

    const assumedCAC=num(inputs.assumedCAC);
    const payback = sim.find(row=> row.cum >= assumedCAC)?.month ?? null;
    const targetPaybackMonths=Math.max(1,Math.round(num(inputs.targetPaybackMonths)));
    const targetCACAtPayback = sim.find(row=> row.month === targetPaybackMonths)?.cum ?? 0;
    const ltvOverCac = assumedCAC>0 ? ltvGrossMarginApprox/assumedCAC : Infinity;

    return { netRevenue, fees, variableCost, marginPerCycle, marginPctOnRevenue, sim, ltvGrossMarginApprox, npv, payback, targetCACAtPayback, ltvOverCac }
  }, [inputs])

  return (
    <div className="container">
      <h1><Calculator size={20}/> Calculateur CAC NC – Abonnement e‑commerce</h1>

      <div className="grid grid-3" style={{marginTop:16}}>
        {/* Col 1 */}
        <div className="card"><div className="content">
          <h3 style={{margin:'0 0 8px 0'}}>Produit & coûts par cycle</h3>
          <label className="label">Prix par cycle ({inputs.currencyCode})</label>
          <input className="number" type="number" step="0.01" value={inputs.pricePerCycle} onChange={e=>handle('pricePerCycle', e.target.value)} />

          <label className="label" style={{marginTop:10}}>COGS par cycle</label>
          <input className="number" type="number" step="0.01" value={inputs.cycleCOGS} onChange={e=>handle('cycleCOGS', e.target.value)} />

          <label className="label" style={{marginTop:10}}>Shipping / fulfillment par cycle</label>
          <input className="number" type="number" step="0.01" value={inputs.shippingPerCycle} onChange={e=>handle('shippingPerCycle', e.target.value)} />

          <label className="label" style={{marginTop:10}}>Autres coûts variables par cycle</label>
          <input className="number" type="number" step="0.01" value={inputs.otherVarPerCycle} onChange={e=>handle('otherVarPerCycle', e.target.value)} />

          <label className="label" style={{marginTop:10}}>Frais de paiement (%)</label>
          <div className="row">
            <input className="slider" type="range" min="0" max="10" step="0.1" value={inputs.processingFeePct*100} onChange={e=>handle('processingFeePct', e.target.value/100)} />
            <span className="inline-val">{(inputs.processingFeePct*100).toFixed(1)}%</span>
          </div>

          <label className="label" style={{marginTop:10}}>Taux de remboursement / retour (%)</label>
          <div className="row">
            <input className="slider" type="range" min="0" max="20" step="0.1" value={inputs.refundRate*100} onChange={e=>handle('refundRate', e.target.value/100)} />
            <span className="inline-val">{(inputs.refundRate*100).toFixed(1)}%</span>
          </div>
        </div></div>

        {/* Col 2 */}
        <div className="card"><div className="content">
          <h3 style={{margin:'0 0 8px 0'}}>Rétention & cadence</h3>
          <label className="label">Intervalle de facturation (mois)</label>
          <input className="number" type="number" step="1" value={inputs.billingInterval} onChange={e=>handle('billingInterval', e.target.value)} />

          <label className="label" style={{marginTop:10}}>Churn mensuel (%)</label>
          <div className="row">
            <input className="slider" type="range" min="0" max="50" step="0.1" value={inputs.monthlyChurn*100} onChange={e=>handle('monthlyChurn', e.target.value/100)} />
            <span className="inline-val">{(inputs.monthlyChurn*100).toFixed(1)}%</span>
          </div>

          <label className="label" style={{marginTop:10}}>Horizon de simulation (mois)</label>
          <input className="number" type="number" step="1" value={inputs.horizonMonths} onChange={e=>handle('horizonMonths', e.target.value)} />

          <label className="label" style={{marginTop:10}}>Taux d'actualisation mensuel (NPV) (%)</label>
          <div className="row">
            <input className="slider" type="range" min="0" max="5" step="0.1" value={inputs.discountRateMonthly*100} onChange={e=>handle('discountRateMonthly', e.target.value/100)} />
            <span className="inline-val">{(inputs.discountRateMonthly*100).toFixed(1)}%</span>
          </div>
        </div></div>

        {/* Col 3 */}
        <div className="card"><div className="content">
          <h3 style={{margin:'0 0 8px 0'}}>Cibles & diagnostics</h3>
          <label className="label">CAC supposé ({inputs.currencyCode})</label>
          <input className="number" type="number" step="0.01" value={inputs.assumedCAC} onChange={e=>handle('assumedCAC', e.target.value)} />

          <label className="label" style={{marginTop:10}}>Objectif payback (mois)</label>
          <input className="number" type="number" step="1" value={inputs.targetPaybackMonths} onChange={e=>handle('targetPaybackMonths', e.target.value)} />

          <div className="row" style={{marginTop:12}}>
            <button className="btn secondary" onClick={reset}><RotateCcw size={16} style={{marginRight:6}}/>Réinitialiser</button>
          </div>
        </div></div>
      </div>

      {/* KPIs */}
      <div className="grid grid-4" style={{marginTop:16}}>
        {[
          {title:'Marge par cycle', value: currency(d.marginPerCycle, inputs.currencyCode), sub:`${pct(d.marginPctOnRevenue)} de marge sur CA`},
          {title:'LTV (marge, approx. ∞)', value: currency(d.ltvGrossMarginApprox, inputs.currencyCode), sub:`Churn ${pct(inputs.monthlyChurn)}`},
          {title:'Payback du CAC supposé', value: d.payback ? `${d.payback} mois` : "Jamais dans l'horizon", sub:`CAC ${currency(num(inputs.assumedCAC), inputs.currencyCode)}`},
          {title:`CAC cible au mois ${inputs.targetPaybackMonths}`, value: currency(d.targetCACAtPayback, inputs.currencyCode), sub:'Pour atteindre le payback cible'}
        ].map((kpi, idx)=>(
          <div key={idx} className="card"><div className="content">
            <div className="kpi-title">{kpi.title}</div>
            <div className="kpi-value">{kpi.value}</div>
            <div className="small">{kpi.sub}</div>
          </div></div>
        ))}
      </div>

      {/* Chart */}
      <div className="card" style={{marginTop:16}}>
        <div className="content">
          <div className="row" style={{gap:8, marginBottom:8}}><TrendingUp size={18}/><h3 style={{margin:0}}>Cumul de marge (par client) vs CAC</h3></div>
          <div className="chart">
            <ResponsiveContainer>
              <LineChart data={d.sim} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tickFormatter={(v)=>`${v}m`} />
                <YAxis tickFormatter={(v)=>currency(v, inputs.currencyCode)} />
                <Tooltip formatter={(v)=>currency(v, inputs.currencyCode)} labelFormatter={(l)=>`Mois ${l}`} />
                <Line type="monotone" dataKey="cum" strokeWidth={2} dot={false} name="Cumul marge" />
                <ReferenceLine y={num(inputs.assumedCAC)} label={`CAC ${currency(num(inputs.assumedCAC), inputs.currencyCode)}`} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="grid grid-2" style={{marginTop:16}}>
        <div className="card"><div className="content">
          <h3 style={{margin:'0 0 8px 0'}}>Détails marge par cycle</h3>
          <ul className="small">
            <li>Revenu net après remboursements : <strong>{currency(d.netRevenue, inputs.currencyCode)}</strong></li>
            <li>Frais de paiement : <strong>{currency(d.fees, inputs.currencyCode)}</strong></li>
            <li>Coûts variables (COGS + shipping + autres + frais) : <strong>{currency(d.variableCost, inputs.currencyCode)}</strong></li>
          </ul>
        </div></div>
        <div className="card"><div className="content">
          <h3 style={{margin:'0 0 8px 0'}}>Guides & bonnes pratiques</h3>
          <ul className="small">
            <li>Cible LTV:CAC ≥ 3:1 (sur marge contribution).</li>
            <li>Payback cible : 1–3 mois (DTC agressif) ou 3–6 mois (premium).</li>
            <li>Suivre churn cohorte (1er cycle vs suivants) et ajuster.</li>
            <li>Inclure support/CS si significatif dans coûts variables.</li>
          </ul>
        </div></div>
      </div>

      <div className="footer" style={{marginTop:16}}>
        Hypothèses: marge contribution (hors coûts fixes). LTV approx. sur horizon infini avec churn géométrique et facturation tous k mois; la simulation est bornée à l'horizon choisi. NPV basée sur cumul mensuel.
      </div>
    </div>
  )
}
