-- Disposable ordered blocks, one unfiltered Scryfall list per owner and
-- direction. A crash can evict these without losing stock. All consumers
-- check the existing non-cycling browse revision before using a block.
CREATE UNLOGGED TABLE inventory_owner_price_block (
  owner_id text NOT NULL REFERENCES "Player"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  descending boolean NOT NULL,
  block_no integer NOT NULL,
  revision bigint NOT NULL,
  total_groups bigint NOT NULL,
  total_copies bigint NOT NULL,
  entries json NOT NULL,
  PRIMARY KEY (owner_id, descending, block_no)
);
