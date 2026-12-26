import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Marketplace.css";
import { AirportArt, ListingArt, MarketIcon } from "./MarketplaceArt";
import { airportMeetupAreas } from "./lib/airportLocations";
import { createMarketplaceListing, loadMarketplaceListings, markMarketplaceListingSold, uploadMarketplaceImages } from "./lib/marketplaceListings";
import { validateMarketplacePhotoSelection } from "./lib/marketplaceImages";
import { startMarketplaceConversation } from "./lib/communityMessaging";

const seedListings = [
  { id:"m1", title:"Samsung 43-inch Smart TV", price:120, category:"Electronics", area:"Domestic Terminal", seller:"Marcus J.", age:"2h", icon:"📺", description:"Works well. Upgraded to a larger TV. Can meet before or after shift." },
  { id:"m2", title:"Airport-approved lunch cooler", price:15, category:"For Sale", area:"Airport MARTA Station", seller:"Tanya R.", age:"5h", icon:"🧊", description:"Clean insulated cooler, good for long shifts." },
  { id:"m3", title:"Twin bed frame", price:0, category:"Free", area:"College Park Station", seller:"David M.", age:"1d", icon:"🛏️", description:"Free metal twin frame. Pickup or airport meetup by arrangement." },
  { id:"m4", title:"Noise-canceling headphones", price:45, category:"Electronics", area:"International Terminal", seller:"Keisha B.", age:"1d", icon:"🎧", description:"Bluetooth headphones in good condition with charging cable." },
  { id:"m5", title:"Looking for small microwave", price:null, category:"Wanted", area:"Domestic Terminal", seller:"Andre S.", age:"2d", icon:"🔎", description:"Looking for an inexpensive countertop microwave in working condition." },
  { id:"m6", title:"Uniform-friendly black work shoes", price:25, category:"Clothing / Uniforms", area:"Employee Lot", seller:"Monica L.", age:"2d", icon:"👟", description:"Men's size 10, lightly worn, slip-resistant." }
];

const categories=["All","For Sale","Free","Wanted","Electronics","Furniture / Home","Clothing / Uniforms","Auto","Tickets / Other"];
const meetupAreas=airportMeetupAreas;



export default function Marketplace({ session }){
  const navigate=useNavigate();
  const [mine,setMine]=useState([]);
  const [community,setCommunity]=useState([]);
  const [loadError,setLoadError]=useState("");
  const [category,setCategory]=useState("All");
  const [query,setQuery]=useState("");
  const [sort,setSort]=useState("recent");
  const [myOnly,setMyOnly]=useState(false);
  const [posting,setPosting]=useState(false);
  const [selected,setSelected]=useState(null);
  const [photos,setPhotos]=useState([]);
  const [publishing,setPublishing]=useState(false);

 useEffect(()=>{if(session&&sessionStorage.getItem("airportPendingAction")==="post-marketplace"){sessionStorage.removeItem("airportPendingAction");const timer=setTimeout(()=>setPosting(true),0);return()=>clearTimeout(timer)}},[session]);
 useEffect(()=>{let active=true;loadMarketplaceListings().then(rows=>{if(!active)return;setMine(rows.filter(x=>x.mine&&x.status==="active"));setCommunity(rows.filter(x=>!x.mine&&x.status==="active"));setLoadError("")}).catch(err=>{if(active)setLoadError(err.message||"Unable to load community listings.")});return()=>{active=false}},[session]);
 function startPosting(){if(session){setPosting(true);return}sessionStorage.setItem("airportAuthReturnTo","/marketplace");sessionStorage.setItem("airportPendingAction","post-marketplace");window.location.assign("/register")}

  const listings=useMemo(()=>[...mine,...community,...seedListings].filter(item=>{
    const categoryMatch=category==="All" || item.category===category || (category==="For Sale" && !["Free","Wanted"].includes(item.category));
    const q=query.trim().toLowerCase();
    return (!myOnly || item.mine) && categoryMatch && (!q || [item.title,item.category,item.area,item.description].join(" ").toLowerCase().includes(q));
  }).sort((a,b)=>sort==="low"?(a.price??Infinity)-(b.price??Infinity):sort==="high"?(b.price??-1)-(a.price??-1):0),[mine,community,category,query,sort,myOnly]);

  async function submitListing(e){
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const priceType=f.get("priceType");
    const listingType=priceType==="free"?"Free":priceType==="wanted"?"Wanted":"Priced";
    try {
      setPublishing(true);
      const item=await createMarketplaceListing({
        title:f.get("title"), category:f.get("category"), listingType,
        price:f.get("price"), area:f.get("area"), description:f.get("description")
      });
      const images=await uploadMarketplaceImages(item.id, photos);
      const complete={...item,images};
      setMine(current=>[complete,...current]);
      setPhotos([]);
      setPosting(false);
      setSelected(complete);
    } catch (err) {
      alert(err.message || "Unable to publish this listing.");
    } finally {
      setPublishing(false);
    }
  }

  async function messageSeller(item){
    if(!session){
      sessionStorage.setItem("airportAuthReturnTo","/marketplace");
      window.location.assign("/register");
      return;
    }
    try{
      const conversationId=await startMarketplaceConversation(item.id);
      navigate(`/messages/${conversationId}`);
    }catch(err){alert(err.message||"Unable to start this conversation.")}
  }

  async function markSold(id){
    try {
      await markMarketplaceListingSold(id);
      setMine(current=>current.filter(x=>x.id!==id));
      setSelected(null);
    } catch (err) {
      alert(err.message || "Unable to update this listing.");
    }
  }

  if(posting) return <main className="page market-page"><button className="market-back" onClick={()=>setPosting(false)}>← Back to Marketplace</button><form className="market-form" onSubmit={submitListing}><span className="eyebrow">POST AN ITEM</span><h1>Create a classified listing.</h1><p>Keep exchanges simple. Choose an airport meetup point instead of sharing a home address.</p><label>Listing title<input name="title" required maxLength="90" placeholder="What are you selling or looking for?" /></label><div className="market-two"><label>Category<select name="category" required defaultValue="For Sale">{categories.filter(x=>x!=="All").map(x=><option key={x}>{x}</option>)}</select></label><label>Listing type<select name="priceType" defaultValue="price"><option value="price">Priced item</option><option value="free">Free</option><option value="wanted">Wanted</option></select></label></div><label>Price<input name="price" type="number" min="0" step="1" placeholder="0" /></label><label>Description<textarea name="description" rows="5" required maxLength="700" placeholder="Condition, size, useful details, and when you can meet." /></label><label>Preferred airport meetup<select name="area" required defaultValue="Domestic Terminal">{meetupAreas.map(x=><option key={x}>{x}</option>)}</select></label><label>Photos (optional, up to 4)<input type="file" accept="image/*" multiple onChange={e=>{try{setPhotos(validateMarketplacePhotoSelection(e.target.files))}catch(err){e.target.value="";setPhotos([]);alert(err.message)}}} /><small className="market-photo-help">{photos.length?`${photos.length} photo${photos.length===1?"":"s"} selected. Photos will be resized and compressed before upload.`:"Large phone photos are automatically resized and compressed before upload."}</small></label><div className="market-safety"><strong>🔒 Keep personal details private.</strong><span>Do not post a home address, phone number, badge number, or other sensitive information.</span></div><button className="continue-button" type="submit" disabled={publishing}>{publishing?"Compressing & publishing…":"Publish Listing →"}</button></form></main>;

  if(selected) return <main className="page market-page"><button className="market-back" onClick={()=>setSelected(null)}>← Back to Marketplace</button><section className="market-detail"><div className="market-detail-image">{selected.images?.length?<img src={selected.images[0].url} alt={selected.title} />:<ListingArt item={selected} />}</div><div><span className="market-category">{selected.category}</span><h1>{selected.title}</h1><div className="market-price">{selected.price===0?"FREE":selected.price==null?"WANTED":`$${selected.price}`}</div><p>{selected.description}</p><div className="market-meta"><span>👤 {selected.seller}</span><span>📍 {selected.area}</span><span>🕒 {selected.age}</span></div><div className="market-meetup"><strong>Airport meetup preferred</strong><p>Arrange the exact time and public meetup point through the platform. Home addresses do not need to be exchanged.</p></div>{selected.mine?<button className="secondary-button" onClick={()=>markSold(selected.id)}>Mark Sold / Remove</button>:<button className="continue-button" onClick={()=>messageSeller(selected)}>Message Seller →</button>}</div></section></main>;

  return <main className="page market-page market-browse">
    <section className="market-hero">
      <div className="market-hero-copy">
        <span className="market-kicker"><span/> AIRPORT COMMUNITY</span>
        <h1>Marketplace</h1>
        <p>Discover items from fellow airport employees. Arrange a convenient public meetup around your shift.</p>
      </div>
      <AirportArt />
      <button className="market-post" onClick={startPosting}><MarketIcon name="plus" size={19}/> Post a listing</button>
    </section>
    <div className="market-search"><MarketIcon name="search" size={21}/><input aria-label="Search marketplace" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search items or meetup locations" /></div>
    <div className="market-section-label"><MarketIcon name="grid" size={17}/> Browse categories</div>
    <div className="market-categories" aria-label="Listing categories">{categories.map(x=><button key={x} aria-pressed={category===x} className={category===x?"active":""} onClick={()=>setCategory(x)}>{x}</button>)}</div>
    <div className="market-results-bar">
      <div><h2>{myOnly?"My listings":"Explore listings"}</h2><span>{listings.length} {listings.length===1?"listing":"listings"}</span></div>
      <div className="market-result-controls">
        {session&&<button className={"market-mine-toggle"+(myOnly?" selected":"")} aria-pressed={myOnly} onClick={()=>setMyOnly(!myOnly)}>My listings</button>}
        <label className="market-sort">Sort
          <select value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Default order</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select>
        </label>
      </div>
    </div>
    {loadError&&<div className="market-empty">Community listings are temporarily unavailable. Sample listings are shown below.</div>}
    <div className="market-grid">{listings.map(item=>{
      const hasPhoto=Boolean(item.images?.length);
      const price=item.price===0?"Free":item.price==null?"Wanted":`$${item.price}`;
      return <button className="listing-card" key={item.id} onClick={()=>setSelected(item)}>
        <div className="listing-image">{hasPhoto?<img src={item.images[0].url} alt=""/>:<ListingArt item={item}/>}
          <span className="listing-type">{item.price===0?"Free":item.price==null?"Wanted":item.category}</span>
        </div>
        <div className="listing-body">
          <strong className="listing-price">{price}</strong>
          <h2>{item.title}</h2>
          <div className="listing-location"><MarketIcon name="pin" size={15}/><span>{item.area}</span></div>
          <div className="listing-seller"><span className="seller-initial">{(item.seller||"A").charAt(0).toUpperCase()}</span><span>{item.seller}</span><span className="listing-age">{item.age}</span></div>
        </div>
      </button>;
    })}</div>
    {!listings.length&&<div className="market-empty">No listings match your search yet.</div>}
    <div className="market-trust"><MarketIcon name="shield" size={22}/><div><strong>Meet safely</strong><span>Use public meetup locations and keep early conversations in the platform.</span></div></div>
  </main>;
}
