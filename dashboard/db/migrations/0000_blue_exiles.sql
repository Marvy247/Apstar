CREATE TABLE "contracts" (
	"id" text PRIMARY KEY NOT NULL,
	"alias" text NOT NULL,
	"network" text DEFAULT 'testnet' NOT NULL,
	"wasm_hash" text,
	"deploy_tx" text,
	"deployed_ledger" integer,
	"deployed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"tx_hash" text NOT NULL,
	"event_index" integer NOT NULL,
	"ledger" integer NOT NULL,
	"ts" bigint NOT NULL,
	"contract_id" text NOT NULL,
	"kind" text NOT NULL,
	"offer_id" bigint,
	"trade_id" bigint,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_tx_hash_event_index_pk" PRIMARY KEY("tx_hash","event_index")
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"key" text PRIMARY KEY NOT NULL,
	"tx_hash" text NOT NULL,
	"description" text NOT NULL,
	"category" text NOT NULL,
	"ledger" integer,
	"checked_at" timestamp with time zone,
	"check_status" text DEFAULT 'unchecked' NOT NULL,
	"check_detail" text
);
--> statement-breakpoint
CREATE TABLE "indexer_state" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"last_ledger" integer NOT NULL,
	"cursor" text,
	"last_run_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text
);
--> statement-breakpoint
CREATE TABLE "nav_prices" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"asset" text NOT NULL,
	"price" numeric(38, 0) NOT NULL,
	"nav_decimals" integer NOT NULL,
	"ts" bigint NOT NULL,
	"source" text DEFAULT 'demo' NOT NULL,
	"tx_hash" text NOT NULL,
	"ledger" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "nav_prices_asset_ts_key" UNIQUE("asset","ts")
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"offer_id" bigint PRIMARY KEY NOT NULL,
	"maker" text NOT NULL,
	"cash_token" text NOT NULL,
	"collateral_token" text NOT NULL,
	"principal_max" numeric(38, 0) NOT NULL,
	"principal_remaining" numeric(38, 0) NOT NULL,
	"min_fill" numeric(38, 0) DEFAULT '0' NOT NULL,
	"rate_bps" integer NOT NULL,
	"haircut_bps" integer NOT NULL,
	"term_secs" bigint NOT NULL,
	"expiry_ts" bigint NOT NULL,
	"posted_ts" bigint NOT NULL,
	"status" text NOT NULL,
	"posted_tx" text NOT NULL,
	"last_ledger" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parties" (
	"address" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"role" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trades" (
	"trade_id" bigint PRIMARY KEY NOT NULL,
	"offer_id" bigint NOT NULL,
	"lender" text NOT NULL,
	"borrower" text NOT NULL,
	"cash_token" text NOT NULL,
	"collateral_token" text NOT NULL,
	"principal" numeric(38, 0) NOT NULL,
	"collateral_amount" numeric(38, 0) NOT NULL,
	"rate_bps" integer NOT NULL,
	"haircut_bps" integer NOT NULL,
	"maintenance_bps" integer NOT NULL,
	"nav_open" numeric(38, 0) NOT NULL,
	"nav_decimals" integer NOT NULL,
	"cash_decimals" integer NOT NULL,
	"collateral_decimals" integer NOT NULL,
	"open_ts" bigint NOT NULL,
	"last_accrual_ts" bigint NOT NULL,
	"maturity_ts" bigint NOT NULL,
	"status" text NOT NULL,
	"margin_deadline_ts" bigint NOT NULL,
	"interest_paid" numeric(38, 0) DEFAULT '0' NOT NULL,
	"fee_paid" numeric(38, 0) DEFAULT '0' NOT NULL,
	"holds" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"closed_ts" bigint NOT NULL,
	"opened_tx" text,
	"last_tx" text,
	"last_ledger" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trades" ADD CONSTRAINT "trades_offer_id_offers_offer_id_fk" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("offer_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_trade_idx" ON "events" USING btree ("trade_id","ledger");--> statement-breakpoint
CREATE INDEX "events_ledger_idx" ON "events" USING btree ("ledger");--> statement-breakpoint
CREATE INDEX "offers_open_idx" ON "offers" USING btree ("status","rate_bps","expiry_ts");--> statement-breakpoint
CREATE INDEX "offers_maker_idx" ON "offers" USING btree ("maker");--> statement-breakpoint
CREATE INDEX "trades_party_idx" ON "trades" USING btree ("borrower","lender","status");--> statement-breakpoint
CREATE INDEX "trades_status_idx" ON "trades" USING btree ("status","maturity_ts");