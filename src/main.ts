import { mount } from "svelte";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "carbon-components-svelte/css/g10.css";
import App from "./App.svelte";
import "./style.css";

mount(App, { target: document.getElementById("app")! });
