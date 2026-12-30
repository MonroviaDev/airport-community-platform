import { useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { days, intents, intentPlan, interpret, questionFor } from "./lib/guide";
import { airportWorkDestinations } from "./lib/airportLocations";
import {
  displayDays,
  displayTime,
  findMember,
  findSyntheticMatches,
  findVanpoolCluster,
} from "./lib/commutePlanner";
import { martaStations } from "./lib/martaStations";
import TimeWheel from "./TimeWheel";
import { isSupabaseConfigured } from "./lib/supabase";
import LocationSearch from "./LocationSearch";
const titles = [
  "What would you like to do?",
  "Where are you starting?",
  "Where do you work?",
  "When do you work?",
  "How would you like to travel?",
  "Your recommendations",
];
const roles = ["rider", "driver", "either"];
function Week({ value = [], set }) {
  return (
    <div className="gwDays">
      {days.map((d) => (
        <button
          type="button"
          key={d}
          aria-pressed={value.includes(d)}
          onClick={() =>
            set(
              value.includes(d) ? value.filter((x) => x !== d) : [...value, d],
            )
          }
        >
          {d}
        </button>
      ))}
    </div>
  );
}
function Summary({ p }) {
  return (
    <p className="gwSummary">
      {[
        p.place,
        p.transfer &&
          martaStations.find((s) => s.nodeCode === p.transfer)?.name,
        p.destination,
        p.direction === "both"
          ? "Round trip"
          : p.direction === "home"
            ? "To home"
            : p.direction
              ? "To work"
              : "",
        p.role,
        displayDays(p.days),
        p.shiftStart && displayTime(p.shiftStart),
        p.shiftEnd && "until " + displayTime(p.shiftEnd),
        p.returnDays &&
          "Home on " +
            displayDays(p.returnDays) +
            (p.returnTime ? " at " + displayTime(p.returnTime) : ""),
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
}
function Results({ p }) {
  const m = findMember(p);
  const matches = findSyntheticMatches(p, p.role, 1);
  const options = [
    [
      "Carpool",
      matches.length
        ? "Top synthetic fit " +
          matches[0].score +
          "% · " +
          displayDays(matches[0].commonDays) +
          " in common"
        : "No close modeled match. Try either role or adjust your time.",
      "/ride-matches",
      matches.length ? 3 : 0,
    ],
    [
      "Vanpool",
      m && findVanpoolCluster(m)
        ? "See a sample group for your area. No live van or seat availability."
        : "No sample group for this shift. Gateway does not track live vans.",
      "/commute-results",
      m && findVanpoolCluster(m) ? 2 : 0,
    ],
    ...["MARTA", "Xpress"].map((name) => {
      const complete = m?.[name.toLowerCase() + "_full_schedule"] === "true";
      return [
        name,
        complete
          ? "The sample covers a full round trip. Check each leg."
          : "Full coverage is unconfirmed. Check the sample times.",
        "/commute-results",
        complete ? 4 : 1,
      ];
    }),
    [
      "MARTA + Last Mile",
      "Choose a station and arrival window for your ride home.",
      "/skip-the-bus",
      p.intent === 4 ? 10 : 0,
    ],
  ];
  return (
    <>
      <Summary p={p} />
      <p>
        Estimates use synthetic commutes. No live member rides are listed.
        Transit and vanpool use the closest sample in your ZIP, which may differ
        from your shift, days or work area.
      </p>
      <div className="gwRow"><Link to="/rides">Find or start a vanpool</Link><Link to="/rides?tab=carpool">Carpool invites &amp; ratings</Link></div>
      {!m ? (
        <p>No model coverage for this ZIP. Go back and try a nearby area.</p>
      ) : (
        <>
          {options
            .sort((a, b) => b[3] - a[3])
            .map(([name, text, url], i) => (
              <Link className="gwOption" key={name} to={url}>
                <strong>
                  {i + 1}. {name} →
                </strong>
                <span>{text}</span>
              </Link>
            ))}
          {isSupabaseConfigured ? (
            <>
              <Link className="gwBtn" to="/transportation-interest">
                {p.role === "driver"
                  ? "Save driving interest"
                  : "Save ride interest"}
              </Link>
              <small>
                Your account saves one workweek. Direction and separate return
                schedules stay in this tab.
              </small>
            </>
          ) : (
            <small>
              Preview only. Account saving is unavailable. You can still explore
              modeled rides.
            </small>
          )}
        </>
      )}
    </>
  );
}
export default function Guide() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const edit = params.has("edit");
  const [initial] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("airportCommutePlan"));
      return (edit || params.has("results")) &&
        saved?.mode === "member" &&
        saved.criteria?.role
        ? saved.criteria
        : null;
    } catch {
      return null;
    }
  });
  const [p, set] = useState(
    initial || {
      days: [],
      ...(intents[params.get("mode")]
        ? intentPlan(Number(params.get("mode")))
        : {}),
    },
  );
  const [step, go] = useState(
    params.has("assistant")
      ? -1
      : params.has("results") && initial
        ? 5
        : edit && initial
          ? 3
          : p.intent != null
            ? 1
            : 0,
  );
  const update = (patch) => set({ ...p, ...patch });
  const valid = [
    p.intent != null,
    p.homeZip,
    p.destination,
    p.shiftStart &&
      p.shiftEnd &&
      p.shiftStart !== p.shiftEnd &&
      p.days?.length &&
      (!p.returnDays || p.returnDays.length),
    p.role,
  ];
  function finish() {
    sessionStorage.setItem("airportMatchRole", p.role);
    sessionStorage.setItem(
      "airportCommutePlan",
      JSON.stringify({
        mode: "member",
        planId: crypto.randomUUID(),
        criteria: p,
        modelMemberId: findMember(p)?.synthetic_id,
      }),
    );
    navigate("/plan-my-commute?results", { replace: true });
    go(5);
    window.scrollTo(0, 0);
  }
  function next() {
    if (step === 4) return finish();
    go(step + 1);
    window.scrollTo(0, 0);
  }
  return (
    <main className="gw gwGuide">
      <section className="gwPanel">
        {step < 0 ? (
          <Assistant p={p} set={set} finish={finish} edit={() => go(0)} />
        ) : (
          <>
            <span className="gwTag">
              Plan my commute · Step {step + 1} of 6
            </span>
            <progress value={step + 1} max="6" />
            <h1>{titles[step]}</h1>
            {step === 0 &&
              intents.map((label, i) => (
                <button
                  className="gwOption"
                  key={label}
                  aria-pressed={p.intent === i}
                  onClick={() => update({ ...intentPlan(i), returnDays: null })}
                >
                  {label}
                </button>
              ))}
            {step === 1 && (
              <>
                {p.intent === 4 && (
                  <label>
                    Station for the ride home
                    <select
                      value={p.transfer || ""}
                      onChange={(e) => update({ transfer: e.target.value })}
                    >
                      <option value="">Choose later</option>
                      {martaStations.map((s) => (
                        <option key={s.nodeCode} value={s.nodeCode}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <LocationSearch plan={p} update={update} />
              </>
            )}
            {step === 2 &&
              airportWorkDestinations.map((destination) => (
                <button
                  className="gwOption"
                  key={destination}
                  aria-pressed={p.destination === destination}
                  onClick={() => update({ destination })}
                >
                  {destination}
                </button>
              ))}
            {step === 3 && (
              <>
                <label>
                  Direction
                  <select
                    value={p.direction}
                    onChange={(e) =>
                      update({ direction: e.target.value, returnDays: null })
                    }
                  >
                    <option value="both">Round trip</option>
                    <option value="work">To work</option>
                    <option value="home">Home from work</option>
                  </select>
                </label>
                <div className="gwRow">
                  {["shiftStart", "shiftEnd"].map((key, i) => (
                    <label key={key}>
                      Shift {i ? "end" : "start"}
                      <input
                        type="time"
                        value={p[key] || ""}
                        onChange={(e) => update({ [key]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
                {p.shiftEnd && p.shiftEnd < p.shiftStart && (
                  <small>Ends the next day.</small>
                )}
                <p>Workdays · select shift start days</p>
                <Week value={p.days} set={(days) => update({ days })} />
                {p.direction === "both" && (
                  <>
                    <button
                      aria-pressed={!!p.returnDays}
                      onClick={() =>
                        update({
                          returnDays: p.returnDays ? null : [...p.days],
                        })
                      }
                    >
                      Different return schedule
                    </button>
                    {p.returnDays && (
                      <>
                        <p>
                          Which shifts need a ride home? Select by shift start
                          day.
                        </p>
                        <Week
                          value={p.returnDays}
                          set={(returnDays) => update({ returnDays })}
                        />
                        <label>
                          Return departure time
                          <input
                            type="time"
                            value={p.returnTime || p.shiftEnd}
                            onChange={(e) =>
                              update({ returnTime: e.target.value })
                            }
                          />
                        </label>
                      </>
                    )}
                  </>
                )}
              </>
            )}
            {step === 4 && (
              <>
                <Summary p={p} />
                {roles.map((role) => (
                  <button
                    className="gwOption"
                    key={role}
                    aria-pressed={p.role === role}
                    onClick={() => update({ role })}
                  >
                    {role === "driver"
                      ? "Driver · offer seats"
                      : role === "rider"
                        ? "Rider · find a seat"
                        : "Either"}
                  </button>
                ))}
              </>
            )}
            {step === 5 && <Results p={p} />}
            <div className="gwRow">
              <button onClick={() => (step ? go(step - 1) : navigate("/"))}>
                ← Back
              </button>
              {step < 5 && (
                <button
                  className="gwBtn"
                  disabled={!valid[step]}
                  onClick={next}
                >
                  {step === 4 ? "See recommendations" : "Continue →"}
                </button>
              )}
            </div>
            {step === 0 && (
              <Link to="/sample-planner">Explore sample commutes</Link>
            )}
          </>
        )}
      </section>
    </main>
  );
}

function Assistant({ p, set, finish, edit }) {
  const [field, question, example] = questionFor(p);
  const [reply, type] = useState("");
  const [error, showError] = useState("");
  const [selectedDays, selectDays] = useState([]);
  const [past, remember] = useState([]);
  const heading = useRef(null);
  useLayoutEffect(() => {
    heading.current.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [field]);
  function accept(next) {
    if (JSON.stringify(next) === JSON.stringify(p)) {
      showError(
        "I couldn't read that answer. Try " +
          example +
          " or use the guided steps.",
      );
      return;
    }
    if (field === "end" && next.shiftStart === next.shiftEnd) {
      showError("Choose a different end time.");
      return;
    }
    remember([...past, p]);
    set(next);
    type("");
    showError("");
  }
  function back() {
    set(past.at(-1));
    remember(past.slice(0, -1));
    type("");
    showError("");
  }
  const choices = {
    intent: intents.map((name, i) => [name, intentPlan(i)]),
    days: [
      ["Weekdays", { days: days.slice(0, 5) }],
      ["Weekends", { days: days.slice(5) }],
      ["Every day", { days }],
    ],
    destination: airportWorkDestinations.map((destination) => [
      destination,
      { destination },
    ]),
    role: [
      ["Ride", { role: "rider" }],
      ["Drive", { role: "driver" }],
      ["Either", { role: "either" }],
    ],
  }[field];
  return (
    <div className="gwAssistant">
      <span className="gwTag">Gateway Commute Assistant</span>
      <h1 ref={heading} tabIndex={-1} id="assistant-question">
        {question}
      </h1>
      {field === "ready" ? (
        <>
          <button className="gwBtn" onClick={finish}>
            See my results
          </button>
          <h2>Your trip</h2>
          <Summary p={p} />
          <button onClick={edit}>Edit trip details</button>
        </>
      ) : (
        <>
          {field === "days" && (
            <>
              <p>Tap each workday or choose a schedule.</p>
              <Week value={selectedDays} set={selectDays} />
              {selectedDays.length > 0 && (
                <button
                  className="gwBtn"
                  onClick={() =>
                    accept({
                      ...p,
                      days: days.filter((d) => selectedDays.includes(d)),
                    })
                  }
                >
                  Use selected days
                </button>
              )}
            </>
          )}
          {(field === "start" || field === "end") && (
            <TimeWheel
              key={field}
              start={field === "end" ? p.shiftStart : null}
              onConfirm={(value) =>
                accept({
                  ...p,
                  [field === "start" ? "shiftStart" : "shiftEnd"]: value,
                })
              }
            />
          )}
          {choices && (
            <div className="gwAnswers">
              {choices.map(([label, patch]) => (
                <button key={label} onClick={() => accept({ ...p, ...patch })}>
                  {label}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              accept(interpret(reply.trim(), p));
            }}
          >
            <label htmlFor="assistant-answer">
              {field === "intent"
                ? "Or describe your commute"
                : choices || field === "start" || field === "end"
                  ? "Or type your answer"
                  : "Your answer"}
            </label>
            <input
              id="assistant-answer"
              aria-labelledby="assistant-question"
              placeholder={example}
              autoComplete="off"
              value={reply}
              onChange={(e) => {
                type(e.target.value);
                showError("");
              }}
              required
            />
            {error && <p role="alert">{error}</p>}
            <button className="gwBtn" disabled={!reply.trim()}>
              Continue
            </button>
          </form>
          {field === "home" && (
            <small>
              Use a city or ZIP here. Use the guided steps for a private address
              search.
            </small>
          )}
          {past.length > 0 && <button onClick={back}>Back</button>}
          <button onClick={edit}>Use guided steps</button>
          {past.length > 0 && <Summary p={p} />}
        </>
      )}
    </div>
  );
}
