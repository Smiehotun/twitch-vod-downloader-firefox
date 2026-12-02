function main_app_colors(){
  return app_colors[color_mode];
}
var bg_classes = [
    { c: 'bg_glower', fill: '#ffffff' },
    { c: 'bg_f0f0f0', fill: '#000000' },
    { c: 'bg_1c1c1c', fill: '#ffffff' },
    { c: 'bg_000000', fill: '#ffffff' },
    { c: 'bg_9047ff', fill: '#ffffff' },
    { c: 'bg_52fc18', fill: '#ffffff' },
    { c: 'bg_gradient', fill: '#ffffff' },
  ];

var color_mode = 'lightmode';
var app_colors = {
  lightmode: {
    btn_border: '#d6dee8',
    icon_color: '#ffffff',
    contrast_icon: '#1e2430',
    bg: "#181a20",
    text: "#181c24",
    mid: "#e8eff7",
    light_fade: "#f3f6fa",
    input_shadow: '#d5dde8',
    input_inset: '#ffffff',
    placeholder: "#8a95a5",
    menu_bg: "#ffffff",
    bg_highlight: "#333945",
    bg_shadow: "#161d26",
    edge: "#db1076",
    bg_border: '#eef1f6',
    border_subtle: 'rgba(15, 23, 42, 0.09)',
    hover_bg: 'rgba(15, 23, 42, 0.045)',
    surface_alt: '#f6f8fb',
  },
  darkmode: {
    btn_border: '#db1076',
    icon_color: '#ffffff',
    contrast_icon: '#f1f3f8',
    bg: "#0e0f13",
    text: "#eef0f6",
    mid: "#272b36",
    light_fade: "#16181f",
    input_shadow: '#090a0e',
    input_inset: '#232630',
    placeholder: "#8c96a8",
    menu_bg: "#181a21",
    bg_highlight: "#6b7485",
    bg_shadow: "#0c0e13",
    edge: "#db1076",
    bg_border: '#12141b',
    border_subtle: 'rgba(255, 255, 255, 0.09)',
    hover_bg: 'rgba(255, 255, 255, 0.065)',
    surface_alt: '#21242e',
  }
};
var main_background_gradient = ()=> `linear-gradient(140deg, ${main_app_colors()?.bg_border} 0%, ${main_app_colors()?.bg_border} 90%, ${main_app_colors()?.edge}99 100%)`;



// var lightmode = {
//   btn_border:'#ccdbe8',
//   icon_color:'#ffffff',
//   contrast_icon:'#1c1c1c',
//   bg: "#1c1c1c",
//   text: "#1c1d1f",
//   mid: "#dae8f5",
//   light_fade: "#e6ebed88",
//   input_shadow:'#ccdbe8',
//   input_inset:'#ffffff',
//   placeholder: "#bcd1e3",
//   menu_bg: "#ffffff",
//   bg_highlight: "#45494d",
//   bg_shadow: "#1d2730",
//   edge:"#db1076",
// };
// var darkmode = {
//   btn_border:'#db1076',
//   icon_color:'#ffffff',
//   contrast_icon:'#ffffff',
//   bg: "#000000",
//   text: "#ffffff",
//   mid: "#dae8f5",
//   input_shadow:'#121212',
//   input_inset:'#0c0c0c',
//   light_fade: "#0a0a0a",
//   placeholder: "#778691",
//   menu_bg: "#1c1c1c",
//   bg_highlight: "#7d8b99",
//   bg_shadow: "#1d2730",
//   edge:"#db1076",
// };
// main_app_colors["bg"] = "#1c1c1c";

// var main_app_colors = {
//   icon_color:'#ffffff',
//   bg: "#000000",
//   text: "#ffffff",
//   mid: "#dae8f5",
//   input_shadow:'#0c0c0c',
//   input_inset:'#000000',
//   light_fade: "#0a0a0a",
//   placeholder: "#1d2730",
//   menu_bg: "#1c1c1c",
//   bg_highlight: "#7d8b99",
//   bg_shadow: "#1d2730",
// };
// main_app_colors["bg"] = "#000000";
