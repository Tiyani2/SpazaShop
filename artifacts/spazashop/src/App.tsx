import { useMemo, useState } from 'react';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { Activity, AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Boxes, ChartNoAxesColumn, Check, ChevronDown, CircleDollarSign, ClipboardList, Download, FileDown, LayoutDashboard, LogOut, Menu, Package, Pencil, Plus, Search, Settings, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { StoreProvider, useStore, type Product, type Movement, type Sale } from './store';

const nav = [
  { href:'/', label:'Overview', icon:LayoutDashboard },
  { href:'/inventory', label:'Inventory', icon:Boxes },
  { href:'/movements', label:'Stock movements', icon:ArrowLeftRight },
  { href:'/sales', label:'Sales', icon:CircleDollarSign },
  { href:'/reports', label:'Reports', icon:ChartNoAxesColumn },
  { href:'/settings', label:'Settings', icon:Settings },
];
const money = (value:number) => new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'}).format(Number.isFinite(value)?value:0);
const dateFmt = (date:string, full=false) => new Intl.DateTimeFormat('en-ZA',full?{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}:{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(date));
const todayStart = () => { const d=new Date();d.setHours(0,0,0,0);return d.getTime(); };
const keyOf = () => crypto.randomUUID();
const validMoneyInput = (value:string) => /^\d+(?:\.\d{1,2})?$/.test(value.trim())&&Number.isFinite(Number(value))&&Number(value)>=0;

function Shell({children}:{children:React.ReactNode}) {
  const [location] = useLocation();
  const store=useStore();
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">S</div><div><div className="brand-name">SpazaShop</div><div className="brand-sub">Stock & till companion</div></div></div>
      <div className="nav-label">Shop desk</div>
      <nav className="nav-list" aria-label="Main navigation">{nav.map(({href,label,icon:Icon})=><Link key={href} href={href} className={`nav-link ${location===href?'active':''}`} aria-current={location===href?'page':undefined} data-testid={`link-nav-${label.toLowerCase().replaceAll(' ','-')}`}><Icon/><span>{label}</span></Link>)}</nav>
      <div className="side-bottom">
        <div className="side-mode"><div className="mode-line"><span className="mode-dot"/>{store.demo?'Demo on this device':'Connected account'}</div><p>{store.demo?'Saved in this browser. Demo records are not real shop data.':'Your shop data is linked to your account.'}</p></div>
        {store.configured&&store.session&&<button className="nav-link" onClick={()=>void store.signOut()} data-testid="button-sign-out"><LogOut/><span>Sign out</span></button>}
        <div style={{fontSize:10,color:'hsl(var(--sidebar-foreground) / .42)',padding:'3px 12px'}}>Made for the daily shop run</div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="crumb">Your shop / <strong style={{color:'hsl(var(--foreground))'}}>{nav.find(n=>n.href===location)?.label||'Workspace'}</strong></div><div className="top-actions"><span className="top-date">{new Intl.DateTimeFormat('en-ZA',{weekday:'short',day:'numeric',month:'short'}).format(new Date())}</span><div className="avatar-dot">{store.session?.user.email?.slice(0,1).toUpperCase()||'S'}</div></div></header>
      {children}
    </main>
     <nav className="bottom-nav" aria-label="Mobile navigation">{nav.map(({href,label,icon:Icon})=><Link key={href} href={href} className={location===href?'active':''} aria-current={location===href?'page':undefined} data-testid={`mobile-nav-${href.slice(1)||'home'}`}><Icon/><span>{label==='Stock movements'?'Moves':label}</span></Link>)}</nav>
    {store.toastMessage&&<div className="toast" role="status" data-testid="status-toast">{store.toastMessage}</div>}
  </div>;
}

function PageHead({eyebrow,title,sub,action}:{eyebrow:string;title:string;sub:string;action?:React.ReactNode}) {
  return <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="page-sub">{sub}</p></div>{action}</div>;
}
function Empty({icon:Icon=Package,title,detail,action}:{icon?:typeof Package;title:string;detail:string;action?:React.ReactNode}) {
  return <div className="empty-state"><div className="empty-mark"><Icon/></div><strong>{title}</strong><p>{detail}</p>{action&&<div style={{marginTop:15}}>{action}</div>}</div>;
}
function Notice({kind='info',children}:{kind?:'info'|'demo'|'error'|'success';children:React.ReactNode}) { return <div className={`notice ${kind}`} role={kind==='error'?'alert':'status'} data-testid={`status-${kind}`}>{children}</div>; }
function LoadState() { return <div className="page"><div className="page-head"><div><div className="eyebrow">Loading your shop</div><h1>One moment</h1></div></div><div className="metric-grid">{[1,2,3,4].map(n=><div className="card metric-card" key={n}><div className="metric-top">Loading summary</div><div className="metric-number" style={{color:'hsl(var(--muted))'}}>—</div></div>)}</div><div className="card" style={{height:240,background:'linear-gradient(90deg,hsl(var(--card)),hsl(var(--muted)),hsl(var(--card)))',backgroundSize:'200% 100%',animation:'shimmer 1.4s ease infinite'}}/></div>; }
function RoutePage({children}:{children:React.ReactNode}) { const s=useStore();if(s.loading)return <LoadState/>;return <>{s.error&&<div style={{padding:'14px 40px 0'}}><Notice kind="error">{s.error} <button className="button button-quiet button-small" onClick={()=>void s.refresh()} style={{marginLeft:10}}>Try again</button></Notice></div>}{children}</>; }

function Dashboard() {
  const s=useStore();
  const low=s.products.filter(p=>p.stock<=p.lowStockThreshold);
  const total=s.products.reduce((n,p)=>n+p.stock,0);
  const stockValue=s.products.reduce((n,p)=>n+nprice(p),0);
  const todays=s.sales.filter(x=>new Date(x.createdAt).getTime()>=todayStart());
  const salesTotal=todays.reduce((n,x)=>n+x.total,0);
  const recent=s.movements.slice(0,5);
  return <RoutePage><div className="page">
    <PageHead eyebrow="Today at a glance" title="Good to see you." sub="A clear view of what is on your shelves and what moved today." action={<Link href="/movements" className="button button-primary" data-testid="button-record-stock"><ArrowLeftRight/> Record stock movement</Link>}/>
    {s.demo&&<Notice kind="demo">You’re looking at sample demo records. They live only in this browser and are not data from a real shop. Start fresh any time in Settings.</Notice>}
    <div className="metric-grid">
      <Metric icon={Boxes} label="Products tracked" value={s.products.length.toLocaleString('en-ZA')} caption="Different items on your list"/>
      <Metric icon={Package} label="Units on hand" value={total.toLocaleString('en-ZA')} caption="Across all products"/>
      <Metric icon={AlertTriangle} label="Need a look" value={low.length.toLocaleString('en-ZA')} caption="At or below your low-stock mark" warning={low.length>0}/>
      <Metric icon={CircleDollarSign} label="Stock at cost" value={money(stockValue)} caption="Only items with a cost price"/>
    </div>
    <div className="dashboard-grid">
      <section className="card panel"><div className="panel-head"><div><div className="eyebrow">Watch list</div><h2 className="panel-title">Worth checking soon</h2></div><Link href="/inventory" className="text-link">All products →</Link></div>
        {low.length?<div className="table-wrap"><table><thead><tr><th>Product</th><th>On hand</th><th>Low mark</th><th>Status</th></tr></thead><tbody>{low.slice(0,5).map(p=><tr key={p.id} data-testid={`row-low-stock-${p.id}`}><td><div className="product-title">{p.name}</div><div className="product-meta">{p.category}</div></td><td className="mono">{p.stock} {p.unit}</td><td className="mono">{p.lowStockThreshold}</td><td><StockBadge product={p}/></td></tr>)}</tbody></table></div>:<Empty title="Shelves look steady" detail="Nothing is at its low-stock mark right now."/>}
        <div className="quick-actions"><Link href="/inventory" className="button button-quiet button-small"><Plus/> Add product</Link><Link href="/sales" className="button button-quiet button-small"><ShoppingBag/> Record a sale</Link></div>
      </section>
      <section className="card panel"><div className="panel-head"><div><div className="eyebrow">Latest activity</div><h2 className="panel-title">Recent stock moves</h2></div><Link href="/movements" className="text-link">Audit history →</Link></div>
        {recent.length?recent.map(m=><MovementRow key={m.id} movement={m}/>):<Empty icon={Activity} title="No movements yet" detail="Stock changes will show here after a delivery, dispatch or sale."/>}
      </section>
    </div>
    <div className="dashboard-grid" style={{marginTop:16}}>
      <section className="card panel"><div className="panel-head"><div><div className="eyebrow">Till notes</div><h2 className="panel-title">Sales today</h2></div><Link href="/sales" className="text-link">Open sales →</Link></div>
        <div style={{display:'flex',alignItems:'end',justifyContent:'space-between',gap:20}}><div><div style={{fontFamily:'var(--app-font-serif)',fontSize:34}} data-testid="value-sales-today">{money(salesTotal)}</div><div className="page-sub">{todays.length} {todays.length===1?'sale':'sales'} recorded today</div></div><div style={{fontSize:11,color:'hsl(var(--muted-foreground))',maxWidth:170,lineHeight:1.6}}>Sales are captured here as entries, with stock deducted in the same step.</div></div>
      </section>
      <section className="summary-total"><div className="label">Today’s till</div><div className="amount">{money(salesTotal)}</div><div className="caption">Recorded sales · {todays.length} {todays.length===1?'entry':'entries'}</div><Link href="/sales" className="button button-warm button-small" style={{marginTop:17}}><Plus/> New sale</Link></section>
    </div>
  </div></RoutePage>;
}
function nprice(p:Product) { return p.costPrice===undefined?0:p.stock*p.costPrice; }
function Metric({icon:Icon,label,value,caption,warning}:{icon:typeof Package;label:string;value:string;caption:string;warning?:boolean}) { return <div className="card metric-card" data-testid={`metric-${label.toLowerCase().replaceAll(' ','-')}`}><div className="metric-top"><span className="metric-icon"><Icon/></span>{label}</div><div className="metric-number" style={warning?{color:'hsl(var(--accent))'}:{}}>{value}</div><p className="metric-foot">{caption}</p></div>; }
function StockBadge({product}:{product:Product}) { const state=product.stock===0?'out':product.stock<=product.lowStockThreshold?'low':'good';return <span className={`badge ${state}`} data-testid={`status-stock-${product.id}`}>{state==='out'?'Out of stock':state==='low'?'Low stock':'In stock'}</span>; }
function MovementRow({movement:m}:{movement:Movement}) { const Icon=m.type==='received'?ArrowDownLeft:m.type==='sale'?ShoppingBag:ArrowUpRight;return <div className="movement-row" data-testid={`item-recent-movement-${m.id}`}><div className="movement-symbol"><Icon/></div><div className="movement-copy"><div className="movement-name">{m.productName}</div><div className="movement-time"><span className={`move-type move-${m.type}`}>{m.type}</span> · {dateFmt(m.createdAt)}</div></div><div className="movement-qty">{m.type==='received'?'+':'−'}{m.quantity}</div></div>; }

function Inventory() {
  const s=useStore();const [query,setQuery]=useState('');const [category,setCategory]=useState('all');const [modal,setModal]=useState(false);const [editing,setEditing]=useState<Product|undefined>();
  const categories=useMemo(()=>Array.from(new Set(s.products.map(p=>p.category))).sort(),[s.products]);
  const items=s.products.filter(p=>(category==='all'||p.category===category)&&(p.name.toLowerCase().includes(query.toLowerCase())||(p.sku||'').toLowerCase().includes(query.toLowerCase())));
  const open=(p?:Product)=>{setEditing(p);setModal(true);};
  const remove=async(p:Product)=>{if(!window.confirm(`Delete ${p.name} from inventory? Its past movement records will remain.`))return;try{await s.deleteProduct(p.id);s.toast('Product removed. Past movement history remains.');}catch(e){s.toast(e instanceof Error?e.message:'Could not delete product.');}};
  return <RoutePage><div className="page">
    <PageHead eyebrow="Keep shelves current" title="Inventory" sub={`${s.products.length} ${s.products.length===1?'product':'products'} tracked · stock changes are made through movements or sales.`} action={<button className="button button-primary" onClick={()=>open()} data-testid="button-add-product"><Plus/> Add product</button>}/>
    {s.demo&&<Notice kind="demo">Demo sample inventory. Add, edit and remove actions are saved locally in this browser.</Notice>}
     <div className="toolbar"><div className="search-field"><Search/><input className="input" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search product or SKU" aria-label="Search product or SKU" data-testid="input-product-search"/></div><select className="select filter-select" value={category} onChange={e=>setCategory(e.target.value)} aria-label="Filter category" data-testid="select-category"><option value="all">All categories</option>{categories.map(c=><option key={c} value={c}>{c}</option>)}</select><span className="page-sub">{items.length} shown</span></div>
    <section className="card panel"><div className="table-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>On hand</th><th>Low mark</th><th>Sell price</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{items.map(p=><tr key={p.id} data-testid={`row-product-${p.id}`}><td><div className="product-title">{p.name}</div><div className="product-meta">{p.sku||'No SKU'} · {p.unit}</div></td><td>{p.category}</td><td className="mono">{p.stock} {p.unit}</td><td className="mono">{p.lowStockThreshold}</td><td>{p.sellingPrice===undefined?'—':money(p.sellingPrice)}</td><td><StockBadge product={p}/></td><td><div className="action-row"><button className="icon-button" aria-label={`Edit ${p.name}`} onClick={()=>open(p)} data-testid={`button-edit-product-${p.id}`}><Pencil/></button><button className="icon-button" aria-label={`Delete ${p.name}`} onClick={()=>void remove(p)} data-testid={`button-delete-product-${p.id}`}><Trash2/></button></div></td></tr>)}</tbody></table></div>
    {!items.length&&<Empty icon={Search} title={s.products.length?'No matches':'Nothing on the list yet'} detail={s.products.length?'Try another name or category.':'Add your first product to start keeping stock current.'} action={!s.products.length?<button className="button button-primary button-small" onClick={()=>open()}><Plus/> Add product</button>:undefined}/>}</section>
    {modal&&<ProductDialog product={editing} onClose={()=>setModal(false)}/>}
  </div></RoutePage>;
}
function ProductDialog({product,onClose}:{product?:Product;onClose:()=>void}) {
  const s=useStore();const [name,setName]=useState(product?.name||'');const [sku,setSku]=useState(product?.sku||'');const [category,setCategory]=useState(product?.category||'Groceries');const [unit,setUnit]=useState(product?.unit||'each');const [threshold,setThreshold]=useState(String(product?.lowStockThreshold??5));const [cost,setCost]=useState(product?.costPrice===undefined?'':String(product.costPrice));const [price,setPrice]=useState(product?.sellingPrice===undefined?'':String(product.sellingPrice));const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const submit=async(e:React.FormEvent)=>{e.preventDefault();setError('');if(!name.trim()||name.trim().length>120||!category.trim()||!unit.trim()||!threshold.trim()||!Number.isSafeInteger(Number(threshold))||Number(threshold)<0||[cost,price].some(v=>v!==''&&!validMoneyInput(v))){setError('Enter a product name (up to 120 characters), category, unit, whole-number low mark and prices with up to two decimal places.');return;}
    setBusy(true);try{await s.saveProduct({name:name.trim(),sku:sku.trim()||undefined,category:category.trim(),unit:unit.trim(),lowStockThreshold:Number(threshold),costPrice:cost===''?undefined:Number(cost),sellingPrice:price===''?undefined:Number(price)},product?.id);s.toast(product?'Product details updated.':'Product added with zero stock.');onClose();}catch(err){setError(err instanceof Error?err.message:'Could not save product.');}finally{setBusy(false);}
  };
  return <Modal title={product?'Edit product':'Add a product'} sub={product?'Update product details. Stock is only changed through stock movements or sales.':'Every new product starts at zero stock.'} close={onClose}><form onSubmit={e=>void submit(e)}><div className="form-grid">
    <Field label="Product name" wide><input className="input" value={name} maxLength={120} onChange={e=>setName(e.target.value)} autoFocus placeholder="e.g. Maize meal 2kg" data-testid="input-product-name"/></Field>
    <Field label="Category"><input className="input" value={category} onChange={e=>setCategory(e.target.value)} placeholder="Groceries" data-testid="input-product-category"/></Field>
    <Field label="Unit"><input className="input" value={unit} onChange={e=>setUnit(e.target.value)} placeholder="each, bottle, bag" data-testid="input-product-unit"/></Field>
    <Field label="SKU (optional)"><input className="input" value={sku} onChange={e=>setSku(e.target.value)} placeholder="Product code" data-testid="input-product-sku"/></Field>
    <Field label="Low-stock mark"><input className="input" type="number" min="0" step="1" value={threshold} onChange={e=>setThreshold(e.target.value)} data-testid="input-low-stock-threshold"/></Field>
    <Field label="Cost price (R, optional)"><input className="input" type="number" min="0" step="0.01" value={cost} onChange={e=>setCost(e.target.value)} placeholder="0.00" data-testid="input-cost-price"/></Field>
    <Field label="Selling price (R, optional)"><input className="input" type="number" min="0" step="0.01" value={price} onChange={e=>setPrice(e.target.value)} placeholder="0.00" data-testid="input-selling-price"/></Field>
    {product&&<div className="wide notice info">Current stock: <strong>{product.stock} {product.unit}</strong>. To change this amount, record a stock movement.</div>}
  </div>{error&&<Notice kind="error">{error}</Notice>}<div className="dialog-actions"><button className="button button-quiet" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy} data-testid="button-save-product">{busy?'Saving…':product?'Save changes':'Add product'}</button></div></form></Modal>;
}
function Field({label,children,wide}:{label:string;children:React.ReactNode;wide?:boolean}) { return <label className={`field ${wide?'wide':''}`}><span className="field-label">{label}</span>{children}</label>; }
function Modal({title,sub,close,children,wide=false}:{title:string;sub:string;close:()=>void;children:React.ReactNode;wide?:boolean}) { return <div className="overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)close();}}><section className={`dialog ${wide?'wide-dialog':''}`} role="dialog" aria-modal="true" aria-label={title}><div className="dialog-head"><div><h2>{title}</h2><p>{sub}</p></div><button type="button" className="dialog-close" onClick={close} aria-label="Close dialog" data-testid="button-close-dialog"><X size={18}/></button></div>{children}</section></div>; }

function Movements() {
  const s=useStore();const [show,setShow]=useState(false);const [filter,setFilter]=useState('all');const [search,setSearch]=useState('');
  const shown=s.movements.filter(m=>(filter==='all'||m.type===filter)&&m.productName.toLowerCase().includes(search.toLowerCase()));
  return <RoutePage><div className="page">
    <PageHead eyebrow="Deliveries in, goods out" title="Stock movements" sub="Record batches together. Each accepted movement leaves an audit trail." action={<button className="button button-primary" onClick={()=>setShow(true)} data-testid="button-new-movement"><Plus/> New movement</button>}/>
    {s.demo&&<Notice kind="demo">These are sample audit records. Batch changes in demo mode are committed together and saved only in this browser.</Notice>}
    <div className="toolbar"><div className="search-field"><Search/><input className="input" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a product in history" aria-label="Find a product in history" data-testid="input-movement-search"/></div><select className="select filter-select" value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter movement type" data-testid="select-movement-type"><option value="all">All movement types</option><option value="received">Received</option><option value="dispatched">Dispatched</option><option value="sale">Sale</option></select><span className="page-sub">{shown.length} records</span></div>
    <section className="card panel movement-table"><div className="table-wrap"><table><thead><tr><th>When</th><th>Product</th><th>Type</th><th>Quantity</th><th>Note</th></tr></thead><tbody>{shown.map(m=><tr key={m.id} data-testid={`row-movement-${m.id}`}><td className="mono">{dateFmt(m.createdAt,true)}</td><td><div className="product-title">{m.productName}</div></td><td><span className={`move-type move-${m.type}`}>{m.type}</span></td><td className="mono">{m.quantity}</td><td style={{color:'hsl(var(--muted-foreground))'}}>{m.note||'—'}</td></tr>)}</tbody></table></div>{!shown.length&&<Empty icon={Activity} title={s.movements.length?'No matching movements':'No stock history yet'} detail={s.movements.length?'Try a different filter.':'Record a delivery or dispatch to start your audit history.'}/>}</section>
    {show&&<MovementDialog close={()=>setShow(false)}/>}
  </div></RoutePage>;
}
function MovementDialog({close}:{close:()=>void}) {
  const s=useStore();const [type,setType]=useState<'received'|'dispatched'>('received');const [selected,setSelected]=useState<Record<string,string>>({});const [note,setNote]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);const [add,setAdd]=useState(false);
  const selectedProducts=s.products.filter(p=>selected[p.id]!==undefined);
  const toggle=(id:string)=>setSelected(old=>{const n={...old};if(n[id]!==undefined)delete n[id];else n[id]='';return n;});
  const validation=()=>{if(!selectedProducts.length)return 'Choose at least one product.';for(const p of selectedProducts){const q=Number(selected[p.id]);if(!Number.isSafeInteger(q)||q<=0)return `Enter a positive whole-number quantity for ${p.name}.`;if(type==='dispatched'&&q>p.stock)return `${p.name} has ${p.stock} on hand. Reduce the dispatch quantity.`;}return '';};
  const apply=async()=>{const problem=validation();setError(problem);if(problem)return;setBusy(true);try{await s.applyMovement(type,selectedProducts.map(p=>({productId:p.id,quantity:Number(selected[p.id])})),note.trim());s.toast(`Batch ${type} movement recorded.`);close();}catch(e){setError(e instanceof Error?e.message:'Movement could not be applied. No stock was changed.');}finally{setBusy(false);}};
  const net=(p:Product)=>p.stock+(type==='received'?1:-1)*Number(selected[p.id]||0);
  return <Modal wide title="Record a stock batch" sub="Select every product in this movement, enter quantities and review the complete change before applying." close={close}>
    <div className="field" style={{marginBottom:14}}><label>Movement direction</label><div role="group" aria-label="Movement direction" style={{display:'flex',gap:8}}><button type="button" className={`button ${type==='received'?'button-primary':'button-quiet'}`} onClick={()=>setType('received')} data-testid="button-movement-received"><ArrowDownLeft/> Received</button><button type="button" className={`button ${type==='dispatched'?'button-primary':'button-quiet'}`} onClick={()=>setType('dispatched')} data-testid="button-movement-dispatched"><ArrowUpRight/> Dispatched</button></div></div>
    {!s.products.length?<Notice kind="info">Add products first, then return here to record their stock.</Notice>:<div className="field"><label>Select products</label><div style={{maxHeight:170,overflow:'auto',border:'1px solid hsl(var(--border))',borderRadius:8,padding:'5px 10px'}}>{s.products.map(p=><label key={p.id} style={{display:'flex',alignItems:'center',gap:9,padding:'8px 0',borderBottom:'1px solid hsl(var(--border) / .6)',color:'hsl(var(--foreground))',fontSize:11}}><input type="checkbox" checked={selected[p.id]!==undefined} onChange={()=>toggle(p.id)} data-testid={`checkbox-movement-product-${p.id}`}/><span style={{flex:1,fontWeight:700}}>{p.name}<small style={{display:'block',fontWeight:400,color:'hsl(var(--muted-foreground))',marginTop:2}}>{p.stock} {p.unit} on hand</small></span><span className="mono">{p.category}</span></label>)}</div></div>}
    <button className="button button-quiet button-small" style={{marginTop:10}} onClick={()=>setAdd(!add)} data-testid="button-add-product-to-batch"><Plus/> Add a new product</button>
    {add&&<InlineAddProduct onCreated={p=>{setSelected(o=>({...o,[p.id]:''}));setAdd(false);}}/>}
    {selectedProducts.length>0&&<div className="batch-list">{selectedProducts.map(p=><div className="batch-row" key={p.id} data-testid={`batch-item-${p.id}`}><div><strong style={{fontSize:11}}>{p.name}</strong><div className="stock-change">{p.stock} → {net(p)} {p.unit}</div></div><input className="input" type="number" min="1" step="1" inputMode="numeric" placeholder="Qty" value={selected[p.id]} onChange={e=>setSelected(o=>({...o,[p.id]:e.target.value}))} aria-label={`Quantity for ${p.name}`} data-testid={`input-movement-quantity-${p.id}`}/><button className="icon-button" onClick={()=>toggle(p.id)} aria-label={`Remove ${p.name}`}><X/></button></div>)}</div>}
    <Field label="Batch note (optional)"><input className="input" value={note} onChange={e=>setNote(e.target.value)} placeholder="Supplier, reason or delivery reference" data-testid="input-movement-note"/></Field>
    {selectedProducts.length>0&&<div className="preview-box" data-testid="movement-preview"><strong>Review before applying · {type}</strong>{selectedProducts.map(p=><div className="preview-line" key={p.id}><span>{p.name}</span><span className="mono">{p.stock} → {net(p)} {p.unit}</span></div>)}</div>}
    {error&&<Notice kind="error">{error}</Notice>}
    <div className="dialog-actions"><button className="button button-quiet" onClick={close}>Cancel</button><button className="button button-primary" onClick={()=>void apply()} disabled={busy||!selectedProducts.length} data-testid="button-apply-movement">{busy?'Applying…':`Apply ${type} batch`}</button></div>
  </Modal>;
}
function InlineAddProduct({onCreated}:{onCreated:(p:Product)=>void}) {
  const s=useStore();const [name,setName]=useState('');const [category,setCategory]=useState('Groceries');const [unit,setUnit]=useState('each');const [error,setError]=useState('');
  const submit=async()=>{if(!name.trim()||!category.trim()||!unit.trim()){setError('Add a name, category and unit.');return;}try{const p=await s.saveProduct({name:name.trim(),category:category.trim(),unit:unit.trim(),lowStockThreshold:5});onCreated(p);}catch(e){setError(e instanceof Error?e.message:'Could not add product.');}};
  return <div style={{padding:12,marginTop:10,background:'hsl(var(--muted))',borderRadius:9}}><div className="form-grid"><Field label="Name"><input className="input" value={name} onChange={e=>setName(e.target.value)} data-testid="input-batch-new-name"/></Field><Field label="Category"><input className="input" value={category} onChange={e=>setCategory(e.target.value)}/></Field><Field label="Unit"><input className="input" value={unit} onChange={e=>setUnit(e.target.value)}/></Field></div>{error&&<Notice kind="error">{error}</Notice>}<button className="button button-warm button-small" style={{marginTop:10}} onClick={()=>void submit()} data-testid="button-save-batch-product">Save and select</button></div>;
}

function Sales() {
  const s=useStore();const [show,setShow]=useState(false);const todays=s.sales.filter(x=>new Date(x.createdAt).getTime()>=todayStart());const total=todays.reduce((n,x)=>n+x.total,0);
  const ordered=[...s.sales].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  return <RoutePage><div className="page">
    <PageHead eyebrow="Till companion" title="Sales" sub="Record a sale with its item lines. Stock is deducted together when you save." action={<button className="button button-primary" onClick={()=>setShow(true)} data-testid="button-new-sale"><Plus/> Record sale</button>}/>
    {s.demo&&<Notice kind="demo">Sample sales are labelled demo. Entries you record here remain in local demo data.</Notice>}
    <div className="sales-layout">
      <section className="card panel"><div className="panel-head"><div><div className="eyebrow">Sales log</div><h2 className="panel-title">Recent entries</h2></div><span className="badge">{s.sales.length} total</span></div>
        {ordered.length?<div className="table-wrap"><table><thead><tr><th>Recorded</th><th>Sale</th><th>Items</th><th>Total</th></tr></thead><tbody>{ordered.slice(0,20).map(sale=>{const count=s.saleItems.filter(i=>i.saleId===sale.id).length;return <tr key={sale.id} data-testid={`row-sale-${sale.id}`}><td className="mono">{dateFmt(sale.createdAt,true)}</td><td><div className="product-title">{sale.note||'Counter sale'}</div><div className="product-meta">Sale reference · {sale.id.slice(0,7)}</div></td><td>{count||'—'}</td><td className="mono">{money(sale.total)}</td></tr>;})}</tbody></table></div>:<Empty icon={ShoppingBag} title="No sales recorded" detail="A sale can include several products and is recorded as one transaction."/>}
      </section>
      <div><div className="summary-total" data-testid="summary-today-sales"><div className="label">Today’s sales total</div><div className="amount">{money(total)}</div><div className="caption">{todays.length} {todays.length===1?'sale':'sales'} today</div></div>
        <section className="card panel" style={{marginTop:13}}><div className="eyebrow">Transaction notes</div><h2 className="panel-title">A tidy till record</h2><p style={{fontSize:11,lineHeight:1.65,color:'hsl(var(--muted-foreground))',margin:'10px 0 0'}}>Enter each product, quantity and unit price. The complete sale and its stock movements are saved together, or not at all.</p></section></div>
    </div>
    {show&&<SaleDialog close={()=>setShow(false)}/>}
  </div></RoutePage>;
}
type SaleLine={productId:string;quantity:string;unitPrice:string};
function SaleDialog({close}:{close:()=>void}) {
  const s=useStore();const [lines,setLines]=useState<SaleLine[]>([{productId:'',quantity:'1',unitPrice:''}]);const [note,setNote]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const update=(idx:number,field:keyof SaleLine,value:string)=>setLines(old=>old.map((x,i)=>i===idx?{...x,[field]:value}:x));
  const changeProduct=(idx:number,id:string)=>{const p=s.products.find(x=>x.id===id);setLines(old=>old.map((x,i)=>i===idx?{...x,productId:id,unitPrice:p?.sellingPrice===undefined?'':String(p.sellingPrice)}:x));};
  const total=lines.reduce((sum,line)=>sum+(Number(line.quantity)||0)*(Number(line.unitPrice)||0),0);
   const issues=()=>{if(!lines.length)return 'Add at least one item.';const ids=new Set<string>();for(const l of lines){const p=s.products.find(x=>x.id===l.productId);if(!p)return 'Choose a product for every line.';if(ids.has(l.productId))return 'Use one line per product; combine quantities for duplicates.';ids.add(l.productId);if(!Number.isSafeInteger(Number(l.quantity))||Number(l.quantity)<=0)return `Enter a positive whole-number quantity for ${p.name}.`;if(!validMoneyInput(l.unitPrice))return `Enter a unit price with up to two decimal places for ${p.name}.`;if(Number(l.quantity)>p.stock)return `${p.name} has only ${p.stock} on hand.`;}return '';};
  const record=async()=>{const issue=issues();setError(issue);if(issue)return;setBusy(true);try{await s.recordSale(lines.map(l=>({productId:l.productId,quantity:Number(l.quantity),unitPrice:Number(l.unitPrice)})),note.trim());s.toast('Sale recorded and stock updated.');close();}catch(e){setError(e instanceof Error?e.message:'Sale could not be recorded. No stock was changed.');}finally{setBusy(false);}};
  return <Modal wide title="Record a sale" sub="Add the sale lines, check the total and confirm. Stock updates as one transaction." close={close}>
    {!s.products.length?<Notice kind="info">Add products and record received stock before entering a sale.</Notice>:<div className="batch-list">{lines.map((l,i)=><div className="line-row" key={i} data-testid={`sale-line-${i}`}><Field label="Product"><select className="select" value={l.productId} onChange={e=>changeProduct(i,e.target.value)} data-testid={`select-sale-product-${i}`}><option value="">Choose</option>{s.products.map(p=><option key={p.id} value={p.id} disabled={p.stock===0}>{p.name} · {p.stock} left</option>)}</select></Field><Field label="Qty"><input className="input" type="number" min="1" step="1" inputMode="numeric" value={l.quantity} onChange={e=>update(i,'quantity',e.target.value)} data-testid={`input-sale-quantity-${i}`}/></Field><Field label="Unit price (R)"><input className="input" type="number" min="0" step="0.01" value={l.unitPrice} onChange={e=>update(i,'unitPrice',e.target.value)} data-testid={`input-sale-price-${i}`}/></Field><button className="icon-button" onClick={()=>setLines(old=>old.length===1?old:old.filter((_,j)=>i!==j))} aria-label={`Remove sale line ${i+1}`}><X/></button></div>)}</div>}
    <button className="button button-quiet button-small" style={{marginTop:10}} onClick={()=>setLines(old=>[...old,{productId:'',quantity:'1',unitPrice:''}])} data-testid="button-add-sale-line"><Plus/> Add another item</button>
    <Field label="Sale note (optional)"><input className="input" value={note} onChange={e=>setNote(e.target.value)} placeholder="Optional till note" data-testid="input-sale-note"/></Field>
    <div className="preview-box" data-testid="sale-preview"><strong>Sale preview</strong>{lines.map((l,i)=>{const p=s.products.find(x=>x.id===l.productId);return <div className="preview-line" key={i}><span>{p?.name||'Choose a product'} × {Number(l.quantity)||0}</span><span className="mono">{money((Number(l.quantity)||0)*(Number(l.unitPrice)||0))}</span></div>;})}<div className="preview-line" style={{borderTop:'1px solid hsl(var(--border))',marginTop:4,paddingTop:8,fontWeight:700}}><span>Total</span><span className="mono">{money(total)}</span></div></div>
    {error&&<Notice kind="error">{error}</Notice>}<div className="dialog-actions"><button className="button button-quiet" onClick={close}>Cancel</button><button className="button button-primary" onClick={()=>void record()} disabled={busy||!s.products.length} data-testid="button-confirm-sale">{busy?'Recording…':'Record sale'}</button></div>
  </Modal>;
}

function Reports() {
  const s=useStore();
  const download=(filename:string,rows:(string|number)[][])=>{const csv=rows.map(row=>row.map(value=>{const text=String(value??'');const safe=typeof value==='string'&&/^[\u0000-\u0020]*[=+\-@]/.test(text)?`'${text}`:text;return`"${safe.replaceAll('"','""')}"`;}).join(',')).join('\r\n');const blob=new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);s.toast(`${filename} downloaded.`);};
  const reports=[
    {title:'Inventory',detail:'Current product list, stock counts, thresholds and prices.',icon:Boxes,run:()=>download('spazashop-inventory.csv',[['Name','SKU','Category','Unit','Stock','Low stock threshold','Cost price (ZAR)','Selling price (ZAR)','Updated'],...s.products.map(p=>[p.name,p.sku||'',p.category,p.unit,p.stock,p.lowStockThreshold,p.costPrice??'',p.sellingPrice??'',p.updatedAt])])},
    {title:'Stock movements',detail:'Audit history with product snapshot, type, quantity, note and timestamp.',icon:ArrowLeftRight,run:()=>download('spazashop-movements.csv',[['Product','Product ID','Type','Quantity','Note','Recorded at'],...s.movements.map(m=>[m.productName,m.productId||'',m.type,m.quantity,m.note||'',m.createdAt])])},
    {title:'Sales',detail:'Recorded sale totals and line items, exported together for your records.',icon:CircleDollarSign,run:()=>download('spazashop-sales.csv',[['Sale ID','Recorded at','Note','Sale total (ZAR)','Product','Quantity','Unit price (ZAR)','Line total (ZAR)'],...s.sales.flatMap(sale=>{const lines=s.saleItems.filter(i=>i.saleId===sale.id);return lines.length?lines.map(i=>[sale.id,sale.createdAt,sale.note||'',sale.total,i.productName,i.quantity,i.unitPrice,i.lineTotal]):[[sale.id,sale.createdAt,sale.note||'',sale.total,'','','','']];})])},
  ];
  return <RoutePage><div className="page"><PageHead eyebrow="Take your records with you" title="Reports" sub="Download a spreadsheet-ready CSV for a bookkeeper or your own records."/>
    {s.demo&&<Notice kind="demo">Exports from demo mode contain sample and locally entered demo records. Check before sharing.</Notice>}
    <div className="report-grid">{reports.map(({title,detail,icon:Icon,run})=><section className="card report-card" key={title} data-testid={`card-report-${title.toLowerCase().replaceAll(' ','-')}`}><div className="report-icon"><Icon/></div><h2>{title}</h2><p>{detail}</p><button className="button button-quiet button-small" onClick={run} data-testid={`button-export-${title.toLowerCase().replaceAll(' ','-')}`}><Download/> Export CSV</button></section>)}</div>
    <section className="card panel" style={{marginTop:15}}><div className="eyebrow">About these files</div><h2 className="panel-title">Portable, plain CSV</h2><p style={{fontSize:11,color:'hsl(var(--muted-foreground))',lineHeight:1.6,margin:'9px 0 0'}}>Files use South African rand values and include the records available in this workspace. Inventory includes current stock; movements retain their product-name snapshot.</p></section>
  </div></RoutePage>;
}

function SettingsPage() {
  const s=useStore();const [resetting,setResetting]=useState(false);const [signing,setSigning]=useState(false);
  const reset=()=>{s.resetDemo();setResetting(false);};
  const signout=async()=>{if(!window.confirm('Sign out of this account on this device?'))return;setSigning(true);try{await s.signOut();}catch(e){s.toast(e instanceof Error?e.message:'Could not sign out.');}finally{setSigning(false);}};
  return <RoutePage><div className="page"><PageHead eyebrow="Your workspace" title="Settings" sub="Choose where your shop data lives and manage this workspace."/>
    <div className="settings-grid"><section className="card settings-section"><div className="eyebrow">Data & persistence</div><h2>{s.demo?'Demo mode on this device':'Supabase account'}</h2><p>{s.demo?'This workspace stores its demo records in this browser’s local storage. It is not shared between devices.':'This workspace uses the configured Supabase project. Your records are scoped to the signed-in account.'}</p>
      <Notice kind={s.demo?'demo':'success'}>{s.demo?'Local demo data is clearly separated from real account data. No backend credentials are needed to try the app.':'Signed in as '+(s.session?.user.email||'your account')+'.'}</Notice>
      {s.demo?<><div className="setting-line"><div><strong>Browser storage</strong><small>Saved automatically on this device</small></div><span className="badge">Local</span></div><div style={{marginTop:15}}><button className="button button-danger" onClick={()=>setResetting(true)} data-testid="button-reset-demo"><Trash2/> Reset demo data</button></div></>:<><div className="setting-line"><div><strong>Signed-in account</strong><small>{s.session?.user.email}</small></div><span className="badge good">Active</span></div><div style={{marginTop:15}}><button className="button button-quiet" onClick={()=>void signout()} disabled={signing} data-testid="button-settings-sign-out"><LogOut/>{signing?'Signing out…':'Sign out'}</button></div></>}
    </section>
    <section className="card settings-section"><div className="eyebrow">First-time setup</div><h2>Connect your own shop account</h2><p>To use an account-backed workspace, configure the public Supabase project values and run the SQL setup from the project documentation.</p>
      <div className="setting-line"><div><strong>1. Add frontend values</strong><small>Use the anon key only. Never put a service-role key in the browser.</small></div></div><code className="config-code">VITE_SUPABASE_URL<br/>VITE_SUPABASE_ANON_KEY</code>
      <div className="setting-line"><div><strong>2. Run the schema</strong><small>Apply supabase/schema.sql in your Supabase project.</small></div></div>
      <div className="setting-line"><div><strong>3. Sign in or create an account</strong><small>Account mode starts empty; demo records are never copied over.</small></div></div>
      {s.configured&&!s.session&&<Notice kind="info">Supabase values are present. Sign in from the account screen to load your own data.</Notice>}
    </section></div>
    {resetting&&<Modal title="Reset demo records?" sub="This restores the original example set and removes locally recorded demo changes." close={()=>setResetting(false)}><Notice kind="error">This action cannot be undone for the current browser’s demo data.</Notice><div className="dialog-actions"><button className="button button-quiet" onClick={()=>setResetting(false)}>Keep data</button><button className="button button-danger" onClick={reset} data-testid="button-confirm-reset-demo">Reset demo records</button></div></Modal>}
  </div></RoutePage>;
}

function AuthScreen() {
  const s=useStore();const [mode,setMode]=useState<'signin'|'signup'>('signin');const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [error,setError]=useState('');const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
  const submit=async(e:React.FormEvent)=>{e.preventDefault();setError('');setMessage('');if(!email.trim()||password.length<6){setError('Enter your email and a password of at least 6 characters.');return;}setBusy(true);try{if(mode==='signin')await s.signIn(email.trim(),password);else{await s.signUp(email.trim(),password);setMessage('Account created. If email confirmation is enabled, check your inbox before signing in.');}}catch(err){setError(err instanceof Error?err.message:'Could not authenticate. Check your email and password.');}finally{setBusy(false);}};
  return <main className="auth-screen"><aside className="auth-aside"><div className="brand"><div className="brand-mark">S</div><div><div className="brand-name">SpazaShop</div><div className="brand-sub">Stock & till companion</div></div></div><div><div className="eyebrow" style={{color:'hsl(var(--sidebar-primary))'}}>A steadier shop day</div><h1>Know what’s on the shelf.</h1><p>Keep deliveries, stock going out and till entries in one practical place. Made to help you keep the daily count close.</p></div><div style={{fontSize:10,opacity:.45}}>Your account is private to you.</div></aside>
    <div className="auth-main"><section className="auth-card"><div className="eyebrow">Account workspace</div><h2>{mode==='signin'?'Welcome back':'Create your account'}</h2><p>Sign in to reach the shop data saved to your account.</p><div className="auth-tabs"><button className={mode==='signin'?'selected':''} onClick={()=>{setMode('signin');setError('');}} data-testid="button-auth-signin-tab">Sign in</button><button className={mode==='signup'?'selected':''} onClick={()=>{setMode('signup');setError('');}} data-testid="button-auth-signup-tab">Create account</button></div>
      <form className="auth-form" onSubmit={e=>void submit(e)}><Field label="Email address"><input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required data-testid="input-auth-email"/></Field><Field label="Password"><input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='signin'?'current-password':'new-password'} minLength={6} required data-testid="input-auth-password"/></Field>
        {error&&<Notice kind="error">{error}</Notice>}{message&&<Notice kind="success">{message}</Notice>}<button className="button button-primary" type="submit" disabled={busy} data-testid="button-auth-submit">{busy?'Please wait…':mode==='signin'?'Sign in':'Create account'}</button></form>
      <p style={{marginTop:17,fontSize:10,lineHeight:1.6}}>New accounts start empty. Demo data stays in local demo mode and is never imported into an account.</p>
    </section></div></main>;
}
function NotFound() { return <div className="page"><PageHead eyebrow="Not on this shelf" title="Page not found" sub="That address does not match a SpazaShop page." action={<Link href="/" className="button button-primary">Back to overview</Link>}/></div>; }
function Router() {
  const s=useStore();
  if(s.configured&&!s.session&&!s.loading)return <AuthScreen/>;
  return <Shell><Switch><Route path="/" component={Dashboard}/><Route path="/inventory" component={Inventory}/><Route path="/movements" component={Movements}/><Route path="/sales" component={Sales}/><Route path="/reports" component={Reports}/><Route path="/settings" component={SettingsPage}/><Route component={NotFound}/></Switch></Shell>;
}
function App() {
  return <StoreProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/,'')}><Router/></WouterRouter></StoreProvider>;
}
export default App;
