function addLoader(params) {

    let text_arr = (params?.text || '...loading...').split('');
    let gap = 2;
    let break_on = text_arr.indexOf(' ');
    let px = 21;
    let flex_width = break_on > 0 ? `width:${break_on*(16+gap)}px;` : '';
    let transform = params?.transform ? params?.transform : 'transform:translate(-10px,-24px);';
    let cells = text_arr.length;
    let cont = ele();
    let grid_cols = Array(cells).fill().map((_,i)=> ` ${px}px`).reduce((a,b)=> a+b);
    a(cont,[['class','loader_cont']]);

    if(params?.top && params.left){
        inlineStyler(cont, `{position:fixed; transform:translate(-8px,-0px); z-index:${topZIndexer()}; top:${params?.top+6}px; left:${params?.left+10}px; border-radius:999px; background: transparent; pointer-events:none;}`);
    }
    if(params?.flex) inlineStyler(cont, `{z-index:${topZIndexer()}; ${flex_width} ${transform} display:flex;flex-wrap:wrap;gap:${gap}px; pointer-events:none;}`);
    if(!params?.flex) inlineStyler(cont, `{display:grid; grid-template-columns:${grid_cols}; grid-gap:${gap}px; pointer-events:none;}`);

    appender({...params,...{cont:cont}});

    Array(cells).fill().forEach((_,i)=> {
        let box = ele();
        cont.appendChild(box);
        a(box,[['class',`load_box box${i}`]]);

        let staggerDelay = (i) * (params?.stagger || 70);
        let animDuration = (params?.duration || 1600);
        inlineStyler(box,`{
            animation-name: loader-animation;
            animation-duration: ${animDuration}ms;
            animation-delay: ${staggerDelay}ms;
            animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
            animation-iteration-count: infinite;
            height:${text_arr[i].trim().length ? px : Math.round(px/2)}px;
            width:${text_arr[i].trim().length ? px : Math.round(px/2)}px;
            ${!text_arr[i].trim().length ? 'transform:translate('+Math.floor(px/4)+'px,'+Math.floor(px/4)+'px);' : ''}
            display:flex;
            justify-content:center;
            align-items: center;
            text-align:center;
            font-size:11px;
            font-weight:600;
            border-radius: 50%;
        }`);
        box.innerText = text_arr[i];
    });

    return cont;
}
// function addLoader(params){
//     // console.log(params);
// 	let text_arr = (params?.text || '...loading...').split('');
//     // let text_arr = text.filter(r=> r.trim());
//     let gap = 3;
//     let break_on = text_arr.indexOf(' ');
//     let px = 28;
//     let flex_width = break_on > 0 ? `width:${break_on*(20+gap)}px;` : '';

//     let transform = params?.transform ? params?.transform : 'transform:translate(-15px,-30px);';
// 	let cells = text_arr.length;

// 	let cont = ele();
//     let grid_cols = Array(cells).fill().map((_,i)=> ` ${px}px`).reduce((a,b)=> a+b);
//     a(cont,[['class','loader_cont']]);
//     if(params?.top && params.left){ inlineStyler(cont, `{position:fixed; transform:translate(-15px,-s0px); z-index:${topZIndexer()}; top:${params?.top+8}px; left:${params?.left+12}px; border-radius:2em; background: transparent;}`); }
//     if(params?.flex) inlineStyler(cont, `{z-index:${topZIndexer()}; ${flex_width} ${transform} display:flex;flex-wrap:wrap;gap:${gap}px;}`);
//     if(!params?.flex) inlineStyler(cont,`{display:grid; grid-template-columns:${grid_cols}; grid-gap:${gap}px;}`)
//     appender({...params,...{cont:cont}});
//     Array(cells).fill().forEach((_,i)=> {
//         let box = ele();
//         cont.appendChild(box);
//         a(box,[['class',`load_box box${i}`]]);
//         inlineStyler(box,`{animation-name: loader-animation;
//         animation-duration: ${(20000)/cells}ms;
//         animation-delay: ${(i)*(cells*7)}ms;
//         animation-timing-function: cubic-bezier(.59,-0.54,.49,1.55);
//         animation-iteration-count: infinite;
//         height:${text_arr[i].trim().length ? px : (px/2)}px;
//         width:${text_arr[i].trim().length ? px : (px/2)}px;
//         ${!text_arr[i].trim().length ? 'transform:translate('+Math.floor(px/4)+'px,'+Math.floor(px/4)+'px);' : ''}
//         text-align:center; font-size:14px;
//         align-items: center;}`);
//         box.innerText = text_arr[i];
//     });
//     // for(let i=0; i<3000; i++){//stupid hacky fix. need to rebuild this whole thing.
//     //     if(!document.getElementsByClassName('loader_cont')?.length){break}
//     //     await delay(100);
//     //     if(i >= 3000){
//     //         Array.from(document.getElementsByClassName('loader_cont'))?.forEach(elm=> {
//     //             if(elm) elm.remove();
//     //         });
//     //     }
//     // }
//     return cont;
// }
// addLoader()
function stopLoader(){
    Array.from(document.getElementsByClassName('loader_cont') || [])?.forEach(elm=> {
        if(elm) elm.remove();
    });
    // if(loading_elm_live) loading_elm_live = false;
}
