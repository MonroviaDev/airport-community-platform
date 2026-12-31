import { useState, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase, isSupabaseConfigured } from "./lib/supabase";
import { displayTime, displayDays } from "./lib/commutePlanner";
import { days } from "./lib/guide";
import { airportWorkDestinations } from "./lib/airportLocations";
import {
  alerts,
  kinds,
  rides,
  submitScan,
  photoBlob,
  samplePhoto,
} from "./lib/rideService";
import "./RideHub.css";
import TrustReview from "./TrustReview";

const stops = [
  "Newnan",
  "Stockbridge",
  "McDonough",
  "Jonesboro",
  "Cumming",
  "Hiram",
  "Snellville",
  "Hamilton Mill",
  "Panola Rd",
  "Hickory Grove",
  "Town Center/Big Shanty",
  "Douglas MMTC",
  "Hewatt Rd",
  "Powder Springs",
  "West Douglas",
  "Dacula",
];
const enterprise =
  "https://www.commutewithenterprise.com/en/locations/atlanta.html";
const partners = [
  [
    "Commute with Enterprise",
    "Search Atlanta vanpools or ask about starting service.",
    enterprise,
  ],
  [
    "Georgia Commute Options",
    "Find vanpool partners and check incentive eligibility.",
    "https://gacommuteoptions.com/commuters/ways-to-get-around/vanpool/",
  ],
  [
    "Shift · ATL Airport CIDs",
    "Ask for help with airport worksites and unusual shifts.",
    "https://shift-atl.com/vanpool/",
  ],
];
function currentPlan() {
  try {
    const plan = JSON.parse(sessionStorage.getItem("airportCommutePlan"));
    return plan?.mode === "member" ? plan.criteria : {};
  } catch {
    return {};
  }
}
function Providers() {
  const p = currentPlan();
  return (
    <section className="gwPanel">
      <span className="gwTag">Operator search</span>
      <h2>Find an existing vanpool</h2>
      <p>
        Check both trips with a provider. They confirm routes, seats and prices.
        Gateway won’t send your details.
      </p>
      {p.destination && (
        <p className="gwSummary">
          For your search · {p.destination} · {displayDays(p.days)} ·{" "}
          {displayTime(p.shiftStart)} to {displayTime(p.shiftEnd)}
        </p>
      )}
      {partners.map(([name, text, url]) => (
        <a
          key={name}
          className="gwOption"
          href={url}
          rel="noopener noreferrer"
          target="_blank"
        >
          <strong>{name} ↗</strong>
          <span>{text}</span>
        </a>
      ))}
    </section>
  );
}
function Create({ run }) {
  const p = currentPlan();
  const [week, change] = useState(p.days || []);
  const [open, toggle] = useState(false);
  return (
    <section className="gwPanel">
      <span className="gwTag">Employee groups</span>
      <h2>Start a vanpool</h2>
      <p>
        Recruit coworkers for a shared schedule. Groups are proposals until an
        operator confirms service.
      </p>
      <button
        className="gwBtn"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? "Cancel" : "Create a group"}
      </button>
      {open && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const args = Object.fromEntries(new FormData(e.currentTarget));
            if (await run("create", { ...args, days: week })) toggle(false);
          }}
        >
          <label>
            Public park and ride
            <select name="pickup" required defaultValue="">
              <option value="" disabled>
                Select pickup
              </option>
              {stops.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Airport worksite
            <select
              name="destination"
              required
              defaultValue={p.destination || ""}
            >
              <option value="" disabled>
                Select destination
              </option>
              {airportWorkDestinations.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <div className="gwRow">
            <label>
              Arrive at work
              <input
                type="time"
                name="arrive"
                defaultValue={p.shiftStart}
                required
              />
            </label>
            <label>
              Leave work
              <input
                type="time"
                name="depart"
                defaultValue={p.shiftEnd}
                required
              />
            </label>
          </div>
          <p>Shift start days · choose all that apply</p>
          <div className="gwDays">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={week.includes(d)}
                onClick={() =>
                  change(
                    week.includes(d)
                      ? week.filter((day) => day !== d)
                      : [...week, d],
                  )
                }
              >
                {d}
              </button>
            ))}
          </div>
          <label>
            Group size including you
            <input
              type="number"
              min="5"
              max="15"
              name="capacity"
              defaultValue="5"
              required
            />
          </label>
          <small>
            Signed-in users see the meeting point, schedule and group size. Only
            accepted members see the roster and discussion. The coordinator sees
            applicants’ display names.
          </small>
          <button className="gwBtn" disabled={!week.length}>
            Publish forming group
          </button>
        </form>
      )}
    </section>
  );
}
function Group({ group: g, run }) {
  const id = g.id;
  const [confirm, setConfirm] = useState(false);
  const [body, write] = useState("");
  return (
    <article className="gwPanel">
      <span className="gwTag">
        {g.mine
          ? "Your group"
          : g.status === "pending"
            ? "Request sent"
            : g.status === "accepted"
              ? "Joined"
              : "Forming"}{" "}
        · {g.count} of {g.capacity} members
      </span>
      <h2>
        {g.pickup} → {g.destination}
      </h2>
      <p>
        {displayDays(days.filter((d) => g.days.includes(d)))} ·{" "}
        {displayTime(g.arrive)} to {displayTime(g.depart)}{" "}
        {g.depart < g.arrive ? "(+1 day)" : ""}
      </p>
      <progress value={g.count} max={g.capacity} />
      {!g.status && (
        <>
          <small>
            Requesting shares your profile name with the organizer. Members can
            see it after approval.
          </small>
          <button
            className="gwBtn"
            disabled={g.count >= g.capacity}
            onClick={() => run("join", { id })}
          >
            {g.count >= g.capacity ? "Full" : "Request to join"}
          </button>
        </>
      )}
      {g.members?.map((m) => (
        <div className="memberRow" key={m.id}>
          <strong>{m.name}</strong> · {m.owner ? "Organizer" : m.status}
          {g.mine && !m.owner && (
            <div>
              {m.status === "pending" && (
                <button
                  className="gwBtn"
                  onClick={() => run("approve", { id, member: m.id })}
                >
                  Approve
                </button>
              )}
              <button onClick={() => run("remove", { id, member: m.id })}>
                {m.status === "pending" ? "Decline" : "Remove"}
              </button>
            </div>
          )}
        </div>
      ))}
      {g.status === "accepted" && (
        <>
          {g.count >= 5 && (
            <p className="gwSummary">
              Ready to ask about a vehicle? Confirm compatible days, a volunteer
              driver and a backup.{" "}
              <a href={enterprise} target="_blank" rel="noreferrer">
                Contact Enterprise ↗
              </a>
            </p>
          )}
          <details>
            <summary>Group conversation</summary>
            <p>Use public meeting points. Never post IDs or home addresses.</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run("post", { id, body })) write("");
              }}
            >
              <input
                aria-label="Group message"
                value={body}
                onChange={(e) => write(e.target.value)}
                required
                maxLength={500}
              />
              <button disabled={!body.trim()}>Post message</button>
            </form>
            {g.posts?.map((post, i) => (
              <p className="gwSummary" key={i}>
                <strong>{post.name}</strong> ·{" "}
                {new Date(post.created).toLocaleString()}
                <br />
                {post.body}
              </p>
            ))}
          </details>
        </>
      )}
      {g.status &&
        (!confirm ? (
          <button onClick={() => setConfirm(true)}>
            {g.mine
              ? "Close group"
              : g.status === "pending"
                ? "Withdraw request"
                : "Leave group"}
          </button>
        ) : (
          <>
            <button onClick={() => run(g.mine ? "close" : "leave", { id })}>
              Confirm {g.mine ? "closure" : "withdrawal"}
            </button>
            <button onClick={() => setConfirm(false)}>Cancel</button>
          </>
        ))}
    </article>
  );
}
function Rating({ id, run }) {
  const [stars, choose] = useState(0);
  return (
    <div>
      <div className="starBar">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            type="button"
            aria-pressed={stars === n}
            aria-label={n + " stars"}
            key={n}
            onClick={() => choose(n)}
          >
            {n <= stars ? "★" : "☆"}
          </button>
        ))}
      </div>
      <button
        className="gwBtn"
        disabled={!stars}
        onClick={() => run("rate", { id, stars })}
      >
        Submit rating
      </button>
    </div>
  );
}
function Carpool({ data, run }) {
  const [code, enter] = useState("");
  return (
    <>
      <section className="gwPanel">
        <span className="gwTag">One invite per trip</span>
        <h2>Carpool with a coworker</h2>
        <p>
          Drivers share a private trip code with one rider they know. The first
          eligible rider who enters it joins. Each of you must confirm the ride
          before rating.
        </p>
        {data.driver ? (
          <button className="gwBtn" onClick={() => run("invite")}>
            Create driver invite
          </button>
        ) : (
          <Link className="gwOption" to="/rides?tab=trust">
            Check driver requirements →
          </Link>
        )}
        {data.rider ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run("pair", { id: code.trim() })) enter("");
            }}
          >
            <label>
              Private code from your driver
              <input
                value={code}
                required
                onChange={(e) => enter(e.target.value)}
                placeholder="Paste trip code"
              />
            </label>
            <button>Join carpool</button>
          </form>
        ) : (
          <Link to="/rides?tab=trust">Verify ID to join →</Link>
        )}
        <p className="gwSummary">
          {data.score
            ? "Your average · " + data.score + " / 5"
            : "No mutual ratings yet"}
        </p>
        <small>
          Only trips rated by both participants count toward your average.
          Partners see your average after three mutually rated trips. With few
          trips, individual ratings may be apparent.
        </small>
      </section>
      {data.trips.map((t) => (
        <article className="gwPanel" key={t.id}>
          <span className="gwTag">
            {new Date(t.date).toLocaleDateString()} ·{" "}
            {t.driving ? "You drive" : "You ride"}
          </span>
          <h2>{t.paired ? t.partner : "Invite a rider"}</h2>
          {t.partnerScore && <p>Partner rating {t.partnerScore} / 5</p>}
          {t.complete ? (
            t.rated ? (
              <p>Rating submitted</p>
            ) : (
              <>
                <p>Rate your {t.driving ? "rider" : "driver"}</p>
                <Rating run={run} id={t.id} />
              </>
            )
          ) : (
            <>
              {!t.valid ? (
                <p>Unavailable. Check verification or create a new invite.</p>
              ) : !t.paired ? (
                <label>
                  Expires after 24 hours
                  <input
                    readOnly
                    onFocus={(e) => e.target.select()}
                    value={t.id}
                  />
                </label>
              ) : t.confirmed ? (
                <p>Waiting for the other member to confirm.</p>
              ) : (
                <button
                  className="gwBtn"
                  onClick={() => run("complete", { id: t.id })}
                >
                  I completed this ride
                </button>
              )}
              <button onClick={() => run("cancel", { id: t.id })}>
                Cancel trip
              </button>
            </>
          )}
        </article>
      ))}
    </>
  );
}
function Trust({ data, user, run, intake, test }) {
  return (
    <section className="gwPanel">
      <span className="gwTag">Trust center</span>
      <h2>Carpool eligibility</h2>
      <p>
        Everyone needs an approved ID. Drivers also need a current license and
        proof of auto insurance. Manual review checks the submitted images and
        dates. This is not a background check or live coverage check.
      </p>
      <p className="gwSummary">
        Rider · {data.rider ? "Approved" : "Not approved"}
        <br />
        Driver · {data.driver ? "Approved" : "Not approved"}
      </p>
      {!intake && (
        <strong>
          Document collection is off. Do not send real documents through
          messages.
        </strong>
      )}
      {Object.entries(kinds).map(([kind, label]) => {
        const documents = data.docs.filter((d) => d.kind === kind);
        const pending = documents.some((d) => d.state === "pending");
        const active = documents.find((d) => d.state === "approved");
        return (
          <div className="memberRow" key={kind}>
            <h3>{label}</h3>
            {active && (
              <p>
                {active.remaining < 0 ? "Expired" : "Approved through"}{" "}
                {active.expires}
              </p>
            )}
            <p>
              {pending
                ? "Awaiting review"
                : documents[0]?.state === "rejected"
                  ? "Last submission rejected"
                  : !active
                    ? "Verification needed"
                    : ""}
            </p>
            {intake && !pending && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const file = new FormData(form).get("photo");
                  if (await run("scan", { user, kind, file })) form.reset();
                }}
              >
                <label>
                  Scan or photograph {label}
                  <input
                    type="file"
                    name="photo"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    required
                  />
                </label>
                <small>
                  {test
                    ? "Only use fictional test documents."
                    : "Only submit your own evidence."}{" "}
                  An authorized reviewer will see the image and record the
                  expiration date. Coworkers cannot see the image.
                </small>
                <button>Send for private review</button>
                {test && (
                  <button
                    type="button"
                    onClick={async () =>
                      run("scan", { kind, file: await samplePhoto(label) })
                    }
                  >
                    Submit sample {label}
                  </button>
                )}
              </form>
            )}
          </div>
        );
      })}
      <small>
        In-app reminders start 30 days before expiration. Expired approvals stop
        new carpool participation until renewed.
      </small>
    </section>
  );
}
export default function RideHub({ session }) {
  const [params] = useSearchParams();
  const tab = params.get("tab") || "vanpools";
  const [demo, switchUser] = useState(null);
  const [data, show] = useState(null);
  const [error, warn] = useState("");
  const [busy, lock] = useState(false);
  const [intake, enable] = useState(false);
  const [filter, search] = useState("");
  const revision = useRef(0);
  const user = session?.user.id;
  const active = demo !== null || !!user;
  const test = demo !== null;
  useEffect(() => {
    if (!active) return;
    let live = true;
    const load = () => {
      const seq = ++revision.current;
      rides(demo)
        .then((value) => {
          if (live && revision.current === seq) show(value);
        })
        .catch((e) => {
          if (live && revision.current === seq) warn(e.message);
        });
    };
    load();
    if (!test)
      supabase.rpc("gateway_intake_enabled").then(({ data }) => {
        if (live) enable(data === true);
      });
    const timer = setInterval(load, 60000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [active, user, test, demo]);
  async function run(op, args = {}) {
    if (busy) return false;
    lock(true);
    warn("");
    ++revision.current;
    try {
      if (op === "scan" && test) {
        args = { kind: args.kind, blob: await photoBlob(args.file) };
      } else if (op === "decide" && !test) {
        const { doc_id, decision, expiry } = args;
        const { error } = await supabase.rpc("gateway_decide", {
          doc_id,
          decision,
          expiry,
        });
        if (error) throw Error(error.message);
        op = "read";
        args = {};
      } else if (op === "scan") {
        await submitScan(args.user, args.kind, args.file);
        op = "read";
        args = {};
      }
      const next = await rides(demo, op, args);
      ++revision.current;
      show(next);
      return true;
    } catch (e) {
      warn(e.message);
      window.scrollTo(0, 0);
      return false;
    } finally {
      lock(false);
    }
  }
  function select(i) {
    show(null);
    enable(false);
    warn("");
    switchUser(i);
  }
  const notices = alerts(data);
  return (
    <main className="gw rideHub">
      <span className="gwTag">Gateway · Shared rides</span>
      <h1>
        {tab === "trust"
          ? "Trust & documents"
          : tab === "carpool"
            ? "Carpools & ratings"
            : "Vanpools"}
      </h1>
      <div className="hubNav">
        {[
          ["vanpools", "Vanpools"],
          ["carpool", "Carpools"],
          ["trust", "Trust"],
        ].map(([key, label]) => (
          <Link
            key={key}
            aria-current={tab === key ? "page" : undefined}
            to={"/rides?tab=" + key}
          >
            {label}
          </Link>
        ))}
      </div>
      {test ? (
        <section className="gwSummary">
          <strong>Simulation · fictional people</strong>
          <p>
            Switch members to test both sides. Data resets on refresh. No
            accounts, bookings or real approvals.
          </p>
          <label>
            Test member
            <select
              disabled={busy}
              value={demo}
              onChange={(e) => select(Number(e.target.value))}
            >
              <option value="0">Avery · driver &amp; reviewer</option>
              <option value="1">Jordan · rider</option>
              <option value="2">Casey · applicant</option>
            </select>
          </label>
          <button disabled={busy} onClick={() => select(null)}>
            Exit test mode
          </button>
        </section>
      ) : null}
      {error && (
        <p className="gwSummary" role="alert">
          {error}
        </p>
      )}
      {notices.length > 0 && (
        <div className="gwSummary" role="status">
          <strong>Renewal reminders</strong>
          {notices.map((n) => (
            <div key={n}>{n}</div>
          ))}
        </div>
      )}
      {tab === "vanpools" && !test && <Providers />}
      {!active && (
        <section className="gwPanel">
          <h2>
            {tab === "vanpools"
              ? "Create or join an employee group"
              : "Member access"}
          </h2>
          {isSupabaseConfigured ? (
            <Link
              className="gwBtn"
              onClick={() =>
                sessionStorage.setItem(
                  "airportAuthReturnTo",
                  "/rides?tab=" + tab,
                )
              }
              to="/register"
            >
              Sign in or create an account
            </Link>
          ) : (
            <p>
              Live accounts are unavailable here. Test with fictional members on
              this device.
            </p>
          )}
        </section>
      )}
      {!test && (
        <button onClick={() => select(tab === "trust" ? 2 : 0)} disabled={busy}>
          {tab === "trust" ? "Test scans & approvals" : "Try with test members"}
        </button>
      )}
      {active && !data && !error && <p role="status">Loading rides…</p>}
      {data && (
        <fieldset key={String(demo)} disabled={busy} className="rideContent">
          {tab === "trust" ? (
            <>
              <TrustReview data={data} run={run} test={test} />
              <Trust
                data={data}
                user={user}
                intake={intake || test}
                test={test}
                run={run}
              />
            </>
          ) : tab === "carpool" ? (
            <Carpool data={data} run={run} />
          ) : (
            <>
              <Create run={run} />
              <h2>Groups forming</h2>
              <label>
                Filter by park and ride
                <select value={filter} onChange={(e) => search(e.target.value)}>
                  <option value="">All locations</option>
                  {stops.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {!data.pools.some((g) => !filter || g.pickup === filter) && (
                <p>No groups here yet. Start one above.</p>
              )}
              {data.pools
                .filter((g) => !filter || g.pickup === filter)
                .map((g) => (
                  <Group key={g.id} group={g} run={run} />
                ))}
            </>
          )}
          <button onClick={() => run("read")}>Refresh</button>
        </fieldset>
      )}
      <Link className="gwOption" to="/plan-my-commute">
        Compare commute options →
      </Link>
    </main>
  );
}

export function RenewalBanner() {
  const [due, setDue] = useState(false);
  useEffect(() => {
    let live = true;
    const refresh = async () => {
      const { data } = await supabase.rpc("gateway_renewal_due");
      if (live) setDue(data === true);
    };
    refresh();
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 300000);
    return () => {
      live = false;
      window.removeEventListener("focus", refresh);
      clearInterval(timer);
    };
  }, []);
  return due ? (
    <div className="gw" role="status">
      <Link className="gwOption" to="/rides?tab=trust">
        A carpool document has expired or expires within 30 days. Review
        renewals
      </Link>
    </div>
  ) : null;
}
