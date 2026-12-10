import { initAllTables } from "./db";
import { syncWatchFolder } from "./importers/orders";
import { syncAdsWatchFolder } from "./importers/ads";
import { syncTransaksiWatchFolders } from "./importers/transaksi";

initAllTables();
const orders = syncWatchFolder(true);
const ads = syncAdsWatchFolder(true);
const tx = syncTransaksiWatchFolders(true);
console.log("Sync complete:", { orders: orders.status, ads: ads.status, tx: tx.status });
