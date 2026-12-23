import pg from "pg";
import { logger } from "../lib/logger.js";
import { MINUTE_MS } from "../utils/time.js";

const CONNECT_TIMEOUT_MS = 4_000;
const CONNECT_ATTEMPTS = 3;

type ConnectCallback = (
	err: Error | undefined,
	client: pg.PoolClient | undefined,
	release: (destroy?: boolean | Error) => void,
) => void;

const isConnectTimeout = (error: unknown) => error instanceof Error && /timeout/i.test(error.message);

/**
 * The hosted database now and then never answers a new connection. Without a
 * limit the request waits forever, so give up quickly and try again; and keep
 * connections open longer, so fewer new ones are needed.
 */
export class DatabasePool extends pg.Pool {
	constructor(connectionString: string | undefined, max: number) {
		super({
			connectionString,
			max,
			connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
			idleTimeoutMillis: 5 * MINUTE_MS,
			keepAlive: true,
		});
		// A connection the database closed while idle; the pool replaces it.
		this.on("error", (err) => logger.warn({ err }, "An idle database connection was lost"));
	}

	private async connectWithRetry(): Promise<pg.PoolClient> {
		for (let attempt = 1; ; attempt++) {
			try {
				return await super.connect();
			} catch (error) {
				if (attempt >= CONNECT_ATTEMPTS || !isConnectTimeout(error)) throw error;
				logger.warn({ attempt }, "The database did not answer in time; connecting again");
			}
		}
	}

	// pg calls this both ways: with a callback (inside pool.query) and as a promise.
	override connect(): Promise<pg.PoolClient>;
	override connect(callback: ConnectCallback): void;
	override connect(callback?: ConnectCallback) {
		const connecting = this.connectWithRetry();
		if (!callback) return connecting;
		connecting.then(
			(client) => callback(undefined, client, client.release.bind(client)),
			(error: Error) => callback(error, undefined, () => {}),
		);
	}
}
