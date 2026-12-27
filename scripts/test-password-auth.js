import assert from "node:assert/strict";
import { createPasswordCredential, verifyPasswordCredential } from "../functions/_lib/local_auth.js";

const password = "RICHLIST-Test-Passphrase-2026!";
const credential = await createPasswordCredential(password);
assert.equal(credential.passwordIterations, 600000);
assert.equal(credential.passwordSalt.length, 32);
assert.equal(credential.passwordHash.length, 64);
assert.equal(await verifyPasswordCredential(password, credential), true);
assert.equal(await verifyPasswordCredential("wrong-password-value", credential), false);
assert.equal(await verifyPasswordCredential(password, { ...credential, passwordIterations: 1000 }), false);
console.log("Password-auth crypto checks passed.");
