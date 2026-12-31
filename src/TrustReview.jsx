import { useState, useEffect } from "react";
import { kinds } from "./lib/rideService";
import { supabase } from "./lib/supabase";

function Review({ doc, run, test }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [date, setDate] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function open() {
    try {
      const blob = test
        ? (await import("./lib/rideDemo")).demoImage(doc.path)
        : (await supabase.storage.from("gateway-evidence").download(doc.path))
            .data;
      if (!blob) throw Error();
      setUrl(URL.createObjectURL(blob));
      setError("");
    } catch {
      setError("Unable to load the scan. Refresh the queue and try again.");
    }
  }
  function decide(decision) {
    return run("decide", {
      doc_id: doc.id,
      decision,
      expiry: decision === "approved" ? date : null,
      path: doc.path,
    });
  }
  return (
    <article className="memberRow">
      <h3>{kinds[doc.kind]}</h3>
      <p>
        {doc.name} · {new Date(doc.submitted).toLocaleString()}
      </p>
      {error && <p role="alert">{error}</p>}
      {!url ? (
        <button onClick={open}>View scan</button>
      ) : (
        <>
          <img
            style={{ width: "100%", borderRadius: 12 }}
            src={url}
            alt={"Submitted " + kinds[doc.kind]}
          />
          <button onClick={() => setUrl("")}>Hide scan</button>
          <label>
            Expiration date
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          {test && (
            <button
              onClick={() => {
                const d = new Date();
                d.setUTCDate(d.getUTCDate() + 30);
                setDate(
                  d.toLocaleDateString("sv-SE", {
                    timeZone: "America/New_York",
                  }),
                );
              }}
            >
              Use 30 days from today
            </button>
          )}
          <p>
            Check the member, document type and expiration before approving.
          </p>
          <button
            className="gwBtn"
            disabled={!date}
            onClick={() => decide("approved")}
          >
            Approve document
          </button>
          <button onClick={() => decide("rejected")}>Reject document</button>
        </>
      )}
    </article>
  );
}
export default function TrustReview({ data, run, test }) {
  return (
    <>
      {test && (
        <section className="gwPanel">
          <span className="gwTag">Practice with fictional documents</span>
          <h2>Test a renewal</h2>
          <p>
            Submit samples as Casey. Switch to Avery to review them, then return
            to Casey to see reminders. Only use fictional images. Photos stay in
            this tab until reviewed or refreshed.
          </p>
          <label>
            Test clock
            <select
              value={data.offset}
              onChange={(e) => run("clock", { offset: Number(e.target.value) })}
            >
              {[
                [0, "Today"],
                [23, "23 days later"],
                [29, "29 days later"],
                [30, "30 days later"],
                [31, "31 days later"],
              ].map(([n, label]) => (
                <option key={n} value={n}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <small>
            Use the 30-day approval shortcut for each sample. The clock affects
            all test members only.
          </small>
        </section>
      )}
      {data.queue && (
        <section className="gwPanel">
          <span className="gwTag">Reviewer</span>
          <h2>Pending reviews ({data.queue.length})</h2>
          <p>Only other members’ pending submissions appear here.</p>
          {data.queue.map((doc) => (
            <Review key={doc.id} doc={doc} run={run} test={test} />
          ))}
        </section>
      )}
    </>
  );
}
