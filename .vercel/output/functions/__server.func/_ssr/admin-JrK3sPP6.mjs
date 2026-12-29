import { r as __toESM } from "../_runtime.mjs";
import { v as Link, y as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as formatDistanceToNow } from "../_libs/date-fns.mjs";
import { f as Download, r as Trash2 } from "../_libs/lucide-react.mjs";
import { n as require_react } from "../_libs/@radix-ui/react-compose-refs+[...].mjs";
import { n as useChatStore } from "./chat-store-BmdOvJbi.mjs";
import { i as resolveModel, n as DEFAULT_SYSTEM, o as MODELS, r as defaultControls } from "./router-D0g9WQk-.mjs";
import { n as require_jsx_runtime } from "../_libs/radix-ui__react-context+react.mjs";
// node_modules/.nitro/vite/services/ssr/assets/admin-JrK3sPP6.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var TEMPERATURES = [
	{
		value: 0,
		label: "Precise"
	},
	{
		value: .4,
		label: "Balanced"
	},
	{
		value: .8,
		label: "Open"
	}
];
var LENGTHS = [
	{
		value: 200,
		label: "Brief"
	},
	{
		value: 450,
		label: "Standard"
	},
	{
		value: 700,
		label: "Long"
	}
];
function saveJson(filename, data) {
	const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	link.click();
	URL.revokeObjectURL(url);
}
function SwitchRow({ on, title, detail, onToggle }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		role: "switch",
		"aria-checked": on,
		onClick: () => onToggle(!on),
		className: "flex min-h-11 w-full items-center gap-4 rounded-md border border-line px-3 py-3 text-left hover:bg-subtle",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "min-w-0 flex-1",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block text-sm font-medium",
				children: title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "mt-0.5 block text-xs leading-relaxed text-muted",
				children: detail
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: `relative h-7 w-12 shrink-0 rounded-pill ${on ? "bg-accent" : "border border-line-strong bg-bg"}`,
			"aria-hidden": "true",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `absolute top-1 size-5 rounded-pill transition-transform duration-150 ${on ? "left-1 translate-x-5 bg-accent-fg" : "left-1 bg-fg"}` })
		})]
	});
}
function AdminPanel() {
	const navigate = useNavigate();
	const conversations = useChatStore((state) => state.conversations);
	const controls = useChatStore((state) => state.controls) ?? defaultControls();
	const modelId = useChatStore((state) => state.modelId);
	const model = resolveModel(modelId, controls);
	const patchControls = useChatStore((state) => state.patchControls);
	const setShown = useChatStore((state) => state.setShown);
	const resetControls = useChatStore((state) => state.resetControls);
	const select = useChatStore((state) => state.select);
	const remove = useChatStore((state) => state.remove);
	const clearAll = useChatStore((state) => state.clearAll);
	const [resetArmed, setResetArmed] = (0, import_react.useState)(false);
	const [clearArmed, setClearArmed] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => {
		useChatStore.persist.rehydrate();
	}, []);
	const messages = conversations.reduce((count, thread) => count + thread.messages.length, 0);
	const threads = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-dvh bg-bg text-fg",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: "sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-bg px-4",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/",
				className: "text-sm font-medium text-muted hover:text-fg",
				children: "Workspace"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-serif text-2xl tracking-tight",
				children: "Admin"
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
			className: "mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "grid grid-cols-3 gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
							label: "Threads",
							value: String(conversations.length)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
							label: "Messages",
							value: String(messages)
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Stat, {
							label: "Route",
							value: controls.paused ? "Paused" : model.connected ? "Live" : "Closed"
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-line bg-elevated p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-xs text-faint",
							children: "01"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-serif text-3xl tracking-tight",
							children: "Workspace"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-2 max-w-xl text-sm leading-relaxed text-muted",
							children: "Pause stops new prompts. Threads already on this device stay put."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "mt-4",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SwitchRow, {
								on: controls.paused,
								title: "Pause sending",
								detail: "The composer stays open, but nothing is sent.",
								onToggle: (paused) => patchControls({ paused })
							})
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-line bg-elevated p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-xs text-faint",
							children: "02"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-serif text-3xl tracking-tight",
							children: "Routes"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-2 max-w-xl text-sm leading-relaxed text-muted",
							children: "Only Grok has a key on this server. Closing it fails the route instead of guessing another model. The others can be hidden, not opened."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
							className: "mt-4 space-y-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SwitchRow, {
								on: controls.grokOpen,
								title: "Grok 4.5",
								detail: controls.grokOpen ? "Live route is open." : "Closed. Prompts are not sent.",
								onToggle: (grokOpen) => patchControls({ grokOpen })
							}) }), MODELS.filter((item) => item.id !== "grok").map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SwitchRow, {
								on: controls.shown[item.id],
								title: item.name,
								detail: "No key. Shown in the picker, still locked.",
								onToggle: (shown) => setShown(item.id, shown)
							}) }, item.id))]
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-line bg-elevated p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-xs text-faint",
							children: "03"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-serif text-3xl tracking-tight",
							children: "Generation"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
							className: "mt-4 block text-sm font-medium",
							htmlFor: "system-prompt",
							children: "System prompt"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							id: "system-prompt",
							value: controls.systemPrompt,
							maxLength: 800,
							rows: 5,
							onChange: (event) => patchControls({ systemPrompt: event.target.value }),
							className: "mt-2 w-full resize-none rounded-md border border-line bg-bg px-3 py-3 text-sm leading-relaxed outline-none"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mt-1 text-xs text-faint tabular-nums",
							children: [controls.systemPrompt.length, " / 800"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-4 text-sm font-medium",
							children: "Temperature"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "mt-2 grid grid-cols-3 gap-2",
							children: TEMPERATURES.map((option) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Choice, {
								selected: controls.temperature === option.value,
								label: option.label,
								onPick: () => patchControls({ temperature: option.value })
							}, option.label))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-4 text-sm font-medium",
							children: "Reply length"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "mt-2 grid grid-cols-3 gap-2",
							children: LENGTHS.map((option) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Choice, {
								selected: controls.maxTokens === option.value,
								label: option.label,
								onPick: () => patchControls({ maxTokens: option.value })
							}, option.label))
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-line bg-elevated p-4",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-end justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-xs text-faint",
							children: "04"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-serif text-3xl tracking-tight",
							children: "Threads"
						})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "inline-flex h-11 items-center gap-2 rounded-md border border-line-strong px-3 text-sm font-medium hover:bg-subtle",
							onClick: () => saveJson("orvyneloa-threads.json", conversations),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "size-4" }), "Export"]
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "mt-4 divide-y divide-line",
						children: threads.map((thread) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
							className: "flex items-center gap-2 py-2",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "min-w-0 flex-1 py-2 text-left",
									onClick: () => {
										select(thread.id);
										navigate({ to: "/" });
									},
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "block truncate text-sm font-medium",
										children: thread.title
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "mt-0.5 block text-xs text-faint tabular-nums",
										children: [
											thread.messages.length,
											" messages",
											thread.updatedAt > 0 ? ` · ${formatDistanceToNow(thread.updatedAt, { addSuffix: true })}` : ""
										]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: "inline-flex size-11 items-center justify-center rounded-md text-faint hover:bg-subtle hover:text-fg",
									"aria-label": `Export ${thread.title}`,
									onClick: () => saveJson(`${thread.title.replace(/[^\w.-]+/g, "-").slice(0, 40) || "thread"}.json`, thread),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Download, { className: "size-4" })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									className: "inline-flex size-11 items-center justify-center rounded-md text-faint hover:bg-subtle hover:text-danger",
									"aria-label": `Delete ${thread.title}`,
									onClick: () => remove(thread.id),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Trash2, { className: "size-4" })
								})
							]
						}, thread.id))
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: "rounded-xl border border-line p-4",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-xs text-faint",
							children: "05"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-serif text-3xl tracking-tight",
							children: "Reset"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-4 flex flex-col gap-3 sm:flex-row",
							children: [resetArmed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Confirm, {
								label: "Reset controls",
								onYes: () => {
									resetControls();
									patchControls({ systemPrompt: DEFAULT_SYSTEM });
									setResetArmed(false);
								},
								onNo: () => setResetArmed(false)
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "h-11 rounded-md border border-line-strong px-4 text-sm font-medium hover:bg-subtle",
								onClick: () => setResetArmed(true),
								children: "Reset controls"
							}), clearArmed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Confirm, {
								label: "Clear threads",
								danger: true,
								onYes: () => {
									clearAll();
									setClearArmed(false);
								},
								onNo: () => setClearArmed(false)
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								className: "h-11 rounded-md px-4 text-sm font-medium text-danger hover:bg-subtle",
								onClick: () => setClearArmed(true),
								children: "Clear every thread"
							})]
						})
					]
				})
			]
		})]
	});
}
function Stat({ label, value }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "rounded-lg border border-line bg-elevated px-3 py-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-xs text-faint",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-1 font-serif text-xl tracking-tight tabular-nums",
			children: value
		})]
	});
}
function Choice({ selected, label, onPick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		"aria-pressed": selected,
		onClick: onPick,
		className: `h-11 rounded-md text-sm font-medium ${selected ? "bg-accent text-accent-fg" : "border border-line bg-bg hover:bg-subtle"}`,
		children: label
	});
}
function Confirm({ label, danger, onYes, onNo }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-11 items-center gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: `text-sm font-medium ${danger ? "text-danger" : "text-fg"}`,
			onClick: onYes,
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
			type: "button",
			className: "text-sm text-muted",
			onClick: onNo,
			children: "Cancel"
		})]
	});
}
var SplitComponent = AdminPanel;
export { SplitComponent as component };
