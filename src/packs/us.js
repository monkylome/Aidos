// Country pack: United States. The Social Security number (SSN).
// Written as 123-45-6789 it is found anywhere; without dashes, only in a field named like ssn.
// Structure rules from the SSA: area 001–899 but not 666, group 01–99, serial 0001–9999.

function validSsn(s) {
  const m = /^(\d{3})-?(\d{2})-?(\d{4})$/.exec(s);
  if (!m) return false;
  const [area, group, serial] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return area > 0 && area !== 666 && area < 900 && group > 0 && serial > 0;
}

export default {
  country: "US",
  detectors: [
    { type: "national_id", label: "Social Security number (SSN)", pattern: /\b\d{3}-\d{2}-\d{4}\b/g, valid: validSsn },
  ],
};
