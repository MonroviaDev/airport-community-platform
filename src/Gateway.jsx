import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadMarketplaceListings } from "./lib/marketplaceListings";
import { loadMyTransportationInterest } from "./lib/transportationInterests";
import { loadMyStationRideRequest } from "./lib/stationRideRequests";
import { displayDays } from "./lib/commutePlanner";
const modes = [
  [
    "Carpool",
    "Share the drive with coworkers.",
    0,
    "M3 16V10L6 4H18L21 10V16H3ZM3 10H21M6 13H8M16 13H18M5 16V19M19 16V19",
  ],
  [
    "MARTA + Last Mile",
    "Connect from rail to a ride home.",
    4,
    "M5 3H19V17H5ZM5 11H19M12 3V11M8 17L5 21M16 17L19 21M8 14H9M15 14H16",
  ],
  [
    "Vanpool",
    "Find a vanpool or start a group.",
    5,
    "M2 16V5H17L22 11V16H19M15 16H9M5 16H2M2 11H22M9 5V11M15 5V11M9 17A2 2 0 1 1 5 17A2 2 0 1 1 9 17M19 17A2 2 0 1 1 15 17A2 2 0 1 1 19 17",
  ],
  [
    "Transit Options",
    "Compare MARTA and Xpress.",
    3,
    "M3 20H16A4 4 0 0 0 16 12H8A4 4 0 0 1 8 4H21M17 1L21 4L17 7",
  ],
];
export function Home({ session }) {
  const [list, set] = useState([]);
  useEffect(() => {
    let live = true;
    loadMarketplaceListings()
      .then((rows) => {
        if (live) set(rows.filter((x) => x.status === "active").slice(0, 3));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [session]);
  return (
    <main className="gw">
      <section className="gwHero">
        <div>
          <span className="gwTag">ATL · Employee transportation</span>
          <h1>
            Find your way
            <br />
            to <em>work.</em>
          </h1>
          <p>
            Find airport coworkers traveling your way, explore transit options,
            and plan your trip home.
          </p>
          <Link className="gwBtn" to="/plan-my-commute">
            Find My Ride
          </Link>
          <Link className="gwOutline" to="/plan-my-commute?mode=2">
            Offer a Ride
          </Link>
        </div>
        <Link className="gwChat" to="/plan-my-commute?assistant">
          <span className="gwTag">✦ &nbsp; Gateway Commute Assistant</span>
          <h2>What’s your shift?</h2>
          <p>“I start at 3:45 AM near Newnan.”</p>
          <strong>Start a conversation →</strong>
        </Link>
      </section>
      <h2>Ways to get there</h2>
      <div className="gwGrid">
        {modes.map(([name, info, i, path]) => (
          <Link className="gwTile" key={name} to={i===5?"/rides":"/plan-my-commute?mode=" + i}>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d={path} />
            </svg>
            <strong>{name}</strong>
            <span>{info}</span>
          </Link>
        ))}
      </div>
      <div className="gwRow"><Link className="gwOption" to="/rides?tab=carpool">Carpool invites &amp; ratings</Link><Link className="gwOption" to="/rides?tab=trust">Trust &amp; documents</Link></div>
      {session && <Dashboard />}
      <section className="gwMarket">
        <span className="gwTag">Community marketplace</span>
        <h2>
          {list.length ? "Featured listings" : "Buy and sell with coworkers"}
        </h2>
        <div className="gwGrid">
          {list.map((x) => (
            <Link className="gwTile" to="/marketplace" key={x.id}>
              {x.images[0] && <img alt="" src={x.images[0].url} />}
              <strong>{x.title}</strong>
              {x.price === null ? "Wanted" : x.price ? "$" + x.price : "Free"}
            </Link>
          ))}
        </div>
        <Link className="gwBtn" to="/marketplace">
          Browse Marketplace
        </Link>
      </section>
      <nav aria-label="Community links">
        {["jobs", "housing", "childcare", "community"].map((x) => (
          <Link key={x} to={"/" + x}>
            {x === "community" ? "Resources" : x}
          </Link>
        ))}
      </nav>
    </main>
  );
}
export function Dashboard() {
  const [records, set] = useState(null);
  useEffect(() => {
    let live = true;
    Promise.all([loadMyTransportationInterest(), loadMyStationRideRequest()])
      .then((r) => {
        if (live) set(r);
      })
      .catch(() => {
        if (live) set(false);
      });
    return () => {
      live = false;
    };
  }, []);
  const active = (records || []).filter((x) => x && x.status !== "closed");
  const describe = (rows) =>
    rows
      .map(
        (x) =>
          x.station_name ||
          x.airport_destination + " · " + displayDays(x.work_days),
      )
      .join(", ") || "None saved";
  return (
    <section className="gw gwDash">
      <h2>My commute</h2>
      {!records ? (
        <p>
          {records === false ? "Couldn’t load saved preferences." : "Loading…"}
        </p>
      ) : (
        <div className="gwGrid">
          {[
            [
              "My ride requests",
              describe(active.filter((x) => x.ride_role !== "driver")),
              "/plan-my-commute",
            ],
            [
              "My offered rides",
              describe(active.filter((x) => x.ride_role !== "rider")),
              "/plan-my-commute?mode=2",
            ],
            ["Matches", "Modeled examples for this tab", "/ride-matches"],
            ["Messages", "Open inbox", "/messages"],
            [
              "Saved preferences",
              describe(active),
              "/my-transportation-interest",
            ],
            [
              "Station requests",
              records[1]?.station_name || "Plan last mile",
              "/skip-the-bus",
            ],
          ].map(([name, text, url]) => (
            <Link key={name} className="gwTile" to={url}>
              <strong>{name}</strong>
              {text}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
