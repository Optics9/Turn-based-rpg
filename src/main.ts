import "./ui/style.css";
import { BattleUI } from "./ui/battleUI";
import { SetupState, initialSetup, renderSetup } from "./ui/setupUI";

const app = document.getElementById("app")!;
const state: SetupState = initialSetup();
let current: BattleUI | null = null;

function showSetup() {
  current?.dispose();
  current = null;
  renderSetup(app, state, (s, opts) => {
    current = new BattleUI(app, { map: s.map, party: s.party, encounter: s.encounter, seed: s.seed }, opts, showSetup);
  });
}
showSetup();
