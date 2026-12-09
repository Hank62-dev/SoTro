import Dexie, { type Table } from "dexie";
import { DB_NAME } from "@/config/constants";
import type { BankCache, Invoice, LandlordSettings, Room } from "@/types";

export class RentBillDB extends Dexie {
  settings!: Table<LandlordSettings, string>;
  rooms!: Table<Room, string>;
  invoices!: Table<Invoice, string>;
  cache!: Table<BankCache, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      settings: "id",
      rooms: "id, roomCode, sortOrder",
      invoices: "id, roomId, billingMonth, status, [roomId+billingMonth]",
    });
    // v2: cache danh sách ngân hàng để dùng offline
    this.version(2).stores({ cache: "id" });
  }
}

export const db = new RentBillDB();
