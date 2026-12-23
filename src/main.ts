import { mount } from "svelte";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "carbon-components-svelte/css/g10.css";
import Root from "./Root.svelte";
import "./style.css";

mount(Root, { target: document.getElementById("app")! });
