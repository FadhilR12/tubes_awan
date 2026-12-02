import { initPage } from "../page.js";
import { mountItemList } from "../components/itemlist.js";

initPage();
mountItemList(document.getElementById("items"));
