import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

export type Product = { id: string; name: string; sku?: string; category: string; unit: string; stock: number; lowStockThreshold: number; costPrice?: number; sellingPrice?: number; createdAt: string; updatedAt: string };
export type Movement = { id: string; productId?: string; productName: string; type: 'received' | 'dispatched' | 'sale'; quantity: number; note?: string; createdAt: string };
export type SaleItem = { id: string; saleId: string; productId?: string; productName: string; quantity: number; unitPrice: number; lineTotal: number };
export type Sale = { id: string; total: number; note?: string; createdAt: string; items?: SaleItem[] };
type LocalData = { products: Product[]; movements: Movement[]; sales: Sale[]; saleItems: SaleItem[] };
type ContextValue = {
  products: Product[]; movements: Movement[]; sales: Sale[]; saleItems: SaleItem[];
  configured: boolean; session: Session | null; loading: boolean; error: string; demo: boolean;
  signIn: (email: string, password: string) => Promise<void>; signUp: (email: string, password: string) => Promise<void>; signOut: () => Promise<void>;
  refresh: () => Promise<void>; saveProduct: (data: Omit<Product, 'id'|'stock'|'createdAt'|'updatedAt'>, id?: string) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>; applyMovement: (type: 'received'|'dispatched', items: { productId: string; quantity: number }[], note: string) => Promise<void>;
  recordSale: (items: { productId: string; quantity: number; unitPrice: number }[], note: string) => Promise<void>;
  resetDemo: () => void; toast: (message: string) => void; toastMessage: string;
};

const STORAGE_KEY = 'spazashop-local-demo-v1';
const now = new Date();
const ago = (minutes: number) => new Date(now.getTime() - minutes * 60000).toISOString();
const initial: LocalData = {
  products: [
    { id:'p-001',name:'Maize meal 2kg',sku:'FOOD-014',category:'Groceries',unit:'bag',stock:18,lowStockThreshold:8,costPrice:24.5,sellingPrice:32,createdAt:ago(9000),updatedAt:ago(80) },
    { id:'p-002',name:'Sunflower oil 750ml',sku:'FOOD-021',category:'Groceries',unit:'bottle',stock:6,lowStockThreshold:8,costPrice:21,sellingPrice:29.99,createdAt:ago(8000),updatedAt:ago(125) },
    { id:'p-003',name:'Still water 500ml',sku:'DRINK-003',category:'Drinks',unit:'bottle',stock:42,lowStockThreshold:12,costPrice:4.2,sellingPrice:7,createdAt:ago(7600),updatedAt:ago(220) },
    { id:'p-004',name:'Brown bread',sku:'BAKE-002',category:'Bakery',unit:'loaf',stock:11,lowStockThreshold:6,costPrice:12,sellingPrice:17,createdAt:ago(6200),updatedAt:ago(22) },
    { id:'p-005',name:'Laundry bar soap',sku:'HOME-008',category:'Household',unit:'bar',stock:13,lowStockThreshold:5,costPrice:8.4,sellingPrice:12,createdAt:ago(5100),updatedAt:ago(360) },
    { id:'p-006',name:'Canned baked beans',sku:'FOOD-032',category:'Groceries',unit:'can',stock:9,lowStockThreshold:10,costPrice:10,sellingPrice:15,createdAt:ago(4500),updatedAt:ago(190) },
    { id:'p-007',name:'Sparkling drink 2L',sku:'DRINK-016',category:'Drinks',unit:'bottle',stock:24,lowStockThreshold:8,costPrice:14,sellingPrice:21,createdAt:ago(3300),updatedAt:ago(420) },
    { id:'p-008',name:'Matches',sku:'HOME-015',category:'Household',unit:'box',stock:0,lowStockThreshold:6,costPrice:1.8,sellingPrice:3,createdAt:ago(2400),updatedAt:ago(35) },
  ],
  movements: [
    { id:'m-8',productId:'p-004',productName:'Brown bread',type:'sale',quantity:1,note:'Counter sale',createdAt:ago(22) },
    { id:'m-1',productId:'p-002',productName:'Sunflower oil 750ml',type:'sale',quantity:1,note:'Counter sale',createdAt:ago(24) },
    { id:'m-2',productId:'p-004',productName:'Brown bread',type:'received',quantity:12,note:'Morning delivery',createdAt:ago(58) },
    { id:'m-3',productId:'p-001',productName:'Maize meal 2kg',type:'sale',quantity:1,createdAt:ago(82) },
    { id:'m-4',productId:'p-008',productName:'Matches',type:'dispatched',quantity:2,note:'Damaged stock',createdAt:ago(130) },
    { id:'m-5',productId:'p-003',productName:'Still water 500ml',type:'received',quantity:24,note:'Supplier drop-off',createdAt:ago(175) },
    { id:'m-6',productId:'p-006',productName:'Canned baked beans',type:'sale',quantity:1,createdAt:ago(215) },
    { id:'m-7',productId:'p-005',productName:'Laundry bar soap',type:'received',quantity:8,note:'Weekly restock',createdAt:ago(360) },
    { id:'m-9',productId:'p-007',productName:'Sparkling drink 2L',type:'sale',quantity:2,note:'Counter sale',createdAt:ago(420) },
    { id:'m-10',productId:'p-002',productName:'Sunflower oil 750ml',type:'sale',quantity:1,note:'Counter sale',createdAt:ago(420) },
  ],
  sales: [
    { id:'s-1',total:46.99,note:'',createdAt:ago(22) }, { id:'s-2',total:47,createdAt:ago(81) },
    { id:'s-3',total:15,createdAt:ago(210) }, { id:'s-4',total:71.99,createdAt:ago(420) },
  ],
  saleItems: [
    { id:'si-1',saleId:'s-1',productId:'p-002',productName:'Sunflower oil 750ml',quantity:1,unitPrice:29.99,lineTotal:29.99 },
    { id:'si-2',saleId:'s-1',productId:'p-004',productName:'Brown bread',quantity:1,unitPrice:17,lineTotal:17 },
    { id:'si-3',saleId:'s-2',productId:'p-001',productName:'Maize meal 2kg',quantity:1,unitPrice:32,lineTotal:32 },
    { id:'si-4',saleId:'s-2',productId:'p-005',productName:'Laundry bar soap',quantity:1,unitPrice:12,lineTotal:12 },
    { id:'si-5',saleId:'s-2',productId:'p-008',productName:'Matches',quantity:1,unitPrice:3,lineTotal:3 },
    { id:'si-6',saleId:'s-3',productId:'p-006',productName:'Canned baked beans',quantity:1,unitPrice:15,lineTotal:15 },
    { id:'si-7',saleId:'s-4',productId:'p-007',productName:'Sparkling drink 2L',quantity:2,unitPrice:21,lineTotal:42 },
    { id:'si-8',saleId:'s-4',productId:'p-002',productName:'Sunflower oil 750ml',quantity:1,unitPrice:29.99,lineTotal:29.99 },
  ],
};
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const client: SupabaseClient | null = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const Context = createContext<ContextValue | null>(null);

function readLocal(): LocalData {
  try { const value = localStorage.getItem(STORAGE_KEY); return value ? JSON.parse(value) as LocalData : initial; }
  catch { return initial; }
}
const dateString = (x: unknown) => typeof x === 'string' ? x : new Date().toISOString();
const mapProduct = (x: any): Product => ({ id:String(x.id),name:x.name,sku:x.sku||undefined,category:x.category||'Other',unit:x.unit||'each',stock:Number(x.stock||0),lowStockThreshold:Number(x.low_stock_threshold??x.lowStockThreshold??0),costPrice:x.cost_price==null?undefined:Number(x.cost_price),sellingPrice:x.selling_price==null?undefined:Number(x.selling_price),createdAt:dateString(x.created_at),updatedAt:dateString(x.updated_at) });
const mapMovement = (x: any): Movement => ({ id:String(x.id),productId:x.product_id||undefined,productName:x.product_name||'Removed product',type:x.movement_type??x.type,quantity:Number(x.quantity),note:x.note||undefined,createdAt:dateString(x.created_at) });
const mapSale = (x: any): Sale => ({ id:String(x.id),total:Number(x.total_amount??x.total),note:x.note||undefined,createdAt:dateString(x.created_at) });
const mapSaleItem = (x: any): SaleItem => ({ id:String(x.id),saleId:String(x.sale_id),productId:x.product_id||undefined,productName:x.product_name||'Removed product',quantity:Number(x.quantity),unitPrice:Number(x.unit_price),lineTotal:Number(x.line_total) });
type TableName = 'products'|'movements'|'sales'|'sale_items';
async function fetchOwnedRows(table:TableName,userId:string,orderColumn:string,ascending:boolean) {
  if(!client)return [];
  const pageSize=1000;
  const rows:any[]=[];
  for(let start=0;;start+=pageSize){
    const {data,error}=await client.from(table).select('*').eq('user_id',userId).order(orderColumn,{ascending}).range(start,start+pageSize-1);
    if(error)throw error;
    rows.push(...(data||[]));
    if(!data||data.length<pageSize)return rows;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [local, setLocal] = useState<LocalData>(readLocal);
  const [session, setSession] = useState<Session|null>(null);
  const [loading, setLoading] = useState(Boolean(client));
  const [error, setError] = useState('');
  const [toastMessage, setToastMessage] = useState('');
  const toast = (message: string) => { setToastMessage(message); window.setTimeout(() => setToastMessage(''), 2800); };
  const configured = Boolean(client);
  const persistLocal = (next: LocalData) => { setLocal(next); localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); };
  const refresh = async () => {
    if (!client || !session?.user) return;
    setLoading(true); setError('');
    try {
      const uid = session.user.id;
      const [products,movements,sales,saleItems] = await Promise.all([
        fetchOwnedRows('products',uid,'name',true),
        fetchOwnedRows('movements',uid,'created_at',false),
        fetchOwnedRows('sales',uid,'created_at',false),
        fetchOwnedRows('sale_items',uid,'created_at',false),
      ]);
      setLocal({ products:products.map(mapProduct),movements:movements.map(mapMovement),sales:sales.map(mapSale),saleItems:saleItems.map(mapSaleItem) });
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your shop data. Check the Supabase setup and table permissions.'); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    if (!client) { setLoading(false); return; }
    client.auth.getSession().then(({data}) => { setSession(data.session); if (data.session) void loadFor(data.session); else setLoading(false); });
    const { data:listener } = client.auth.onAuthStateChange((_event,next) => {
      setSession(next); if (next) void loadFor(next); else { setLocal({products:[],movements:[],sales:[],saleItems:[]});setLoading(false); }
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  const loadFor = async (s: Session) => {
    setSession(s); setLoading(true);
    try {
      const uid=s.user.id;
      const [products,movements,sales,saleItems]=await Promise.all([
        fetchOwnedRows('products',uid,'name',true),
        fetchOwnedRows('movements',uid,'created_at',false),
        fetchOwnedRows('sales',uid,'created_at',false),
        fetchOwnedRows('sale_items',uid,'created_at',false),
      ]);
      setLocal({products:products.map(mapProduct),movements:movements.map(mapMovement),sales:sales.map(mapSale),saleItems:saleItems.map(mapSaleItem)});setError('');
    } catch(e) { setError(e instanceof Error?e.message:'Could not load your shop data. Check supabase/schema.sql and row-level security.'); }
    finally { setLoading(false); }
  };
  const signIn = async(email:string,password:string) => { if(!client)return;const {error:e}=await client.auth.signInWithPassword({email,password});if(e)throw e; };
  const signUp = async(email:string,password:string) => { if(!client)return;const {error:e}=await client.auth.signUp({email,password});if(e)throw e; };
  const signOut = async() => { if(client){const {error:e}=await client.auth.signOut();if(e)throw e;} };
  const saveProduct: ContextValue['saveProduct'] = async(data,id) => {
    if(client&&session){
      const row={name:data.name,sku:data.sku||null,category:data.category,unit:data.unit,low_stock_threshold:data.lowStockThreshold,cost_price:data.costPrice??null,selling_price:data.sellingPrice??null};
      const result=id?await client.from('products').update({...row,updated_at:new Date().toISOString()}).eq('id',id).eq('user_id',session.user.id).select('*').single():await client.from('products').insert({...row,user_id:session.user.id}).select('*').single();
      if(result.error)throw result.error;await refresh();return mapProduct(result.data);
    }
    const existing=id?local.products.find(p=>p.id===id):undefined;const stamp=new Date().toISOString();
    const product:Product={...data,id:id||crypto.randomUUID(),stock:existing?.stock??0,createdAt:existing?.createdAt||stamp,updatedAt:stamp};
    persistLocal({...local,products:id?local.products.map(p=>p.id===id?product:p):[product,...local.products]});
    return product;
  };
  const deleteProduct: ContextValue['deleteProduct'] = async(id) => {
    if(client&&session){const {error:e}=await client.from('products').delete().eq('id',id).eq('user_id',session.user.id);if(e)throw e;await refresh();return;}
    persistLocal({...local,products:local.products.filter(p=>p.id!==id)});
  };
  const applyMovement: ContextValue['applyMovement'] = async(type,items,note) => {
    if(client&&session){
      const {error:e}=await client.rpc('apply_stock_movement_batch',{p_items:items.map(i=>({product_id:i.productId,quantity:i.quantity})),p_type:type,p_note:note||null});
      if(e)throw e;await refresh();return;
    }
    if(!items.length)throw new Error('Choose at least one product. No stock was changed.');
    if(new Set(items.map(i=>i.productId)).size!==items.length)throw new Error('A product can only appear once in a batch. No stock was changed.');
    const totals=new Map<string,number>();items.forEach(i=>totals.set(i.productId,(totals.get(i.productId)||0)+i.quantity));
    if(items.some(i=>!local.products.some(p=>p.id===i.productId)||!Number.isInteger(i.quantity)||i.quantity<=0)||[...totals].some(([id,quantity])=>type==='dispatched'&&(local.products.find(p=>p.id===id)?.stock||0)<quantity))throw new Error('The batch is no longer valid. No stock was changed.');
    const products=local.products.map(p=>{const quantity=totals.get(p.id);return quantity?{...p,stock:p.stock+(type==='received'?quantity:-quantity),updatedAt:new Date().toISOString()}:p;});
    const movements=items.map(i=>({id:crypto.randomUUID(),productId:i.productId,productName:local.products.find(p=>p.id===i.productId)!.name,type,quantity:i.quantity,note:note||undefined,createdAt:new Date().toISOString()} as Movement));
    persistLocal({...local,products,movements:[...movements,...local.movements]});
  };
  const recordSale: ContextValue['recordSale'] = async(items,note) => {
    if(client&&session){const {error:e}=await client.rpc('record_sale',{p_items:items.map(i=>({product_id:i.productId,quantity:i.quantity,unit_price:i.unitPrice})),p_note:note||null});if(e)throw e;await refresh();return;}
    if(new Set(items.map(i=>i.productId)).size!==items.length)throw new Error('Use one line per product. No sale was recorded.');
    const quantities=new Map<string,number>();items.forEach(i=>quantities.set(i.productId,(quantities.get(i.productId)||0)+i.quantity));
    const invalid=items.some(i=>!local.products.some(p=>p.id===i.productId)||!Number.isInteger(i.quantity)||i.quantity<=0||!Number.isFinite(i.unitPrice)||i.unitPrice<0)||[...quantities].some(([id,quantity])=>(local.products.find(p=>p.id===id)?.stock||0)<quantity);
    if(!items.length||invalid)throw new Error('Check each item and available stock. No sale was recorded.');
    const saleId=crypto.randomUUID(),createdAt=new Date().toISOString();
    const createdItems:SaleItem[]=items.map(i=>{const p=local.products.find(x=>x.id===i.productId)!;const lineTotal=Number((i.quantity*i.unitPrice).toFixed(2));return{id:crypto.randomUUID(),saleId,productId:p.id,productName:p.name,quantity:i.quantity,unitPrice:i.unitPrice,lineTotal};});
    const sale:Sale={id:saleId,total:Number(createdItems.reduce((a,i)=>a+i.lineTotal,0).toFixed(2)),note:note||undefined,createdAt};
    const products=local.products.map(p=>{const amount=items.filter(i=>i.productId===p.id).reduce((n,i)=>n+i.quantity,0);return amount?{...p,stock:p.stock-amount,updatedAt:createdAt}:p;});
    const movements=createdItems.map(i=>({id:crypto.randomUUID(),productId:i.productId,productName:i.productName,type:'sale' as const,quantity:i.quantity,note:note||undefined,createdAt}));
    persistLocal({...local,products,sales:[sale,...local.sales],saleItems:[...createdItems,...local.saleItems],movements:[...movements,...local.movements]});
  };
  const resetDemo = () => { const clean=JSON.parse(JSON.stringify(initial)) as LocalData;persistLocal(clean);toast('Demo data restored.'); };
  const value = useMemo<ContextValue>(()=>({...local,configured,session,loading,error,demo:!configured,signIn,signUp,signOut,refresh,saveProduct,deleteProduct,applyMovement,recordSale,resetDemo,toast,toastMessage}),[local,configured,session,loading,error,toastMessage]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStore() { const value=useContext(Context);if(!value)throw new Error('useStore must be used inside StoreProvider');return value; }
