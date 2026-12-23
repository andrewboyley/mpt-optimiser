import { mount } from "svelte";
import Harness from "./BoundaryHarness.svelte";
mount(Harness, { target: document.getElementById("app")! });
