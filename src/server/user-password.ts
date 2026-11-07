import "server-only";
import bcrypt from "bcryptjs";

// Host account passwords (bcrypt). The guest page's event password uses scrypt in ./password.ts.
const COST = 12;

export const hashUserPassword = (password: string) => bcrypt.hash(password, COST);

/** Constant work whether or not the user exists, so timing doesn't reveal which emails have accounts. */
const DUMMY = bcrypt.hashSync("not-a-real-password", COST);
export const checkUserPassword = (password: string, hash: string | null | undefined) => bcrypt.compare(password, hash ?? DUMMY).then((ok) => ok && !!hash);
