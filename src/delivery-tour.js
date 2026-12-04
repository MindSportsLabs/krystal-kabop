// Each order adds one decision to the previous chapter's controls.
const orders=[
 {name:'First Batch',mode:'South',recipe:'K',hint:'Shoot a Cherry. When the paddle glows, tap Flip.'},
 {name:'Twin Chutes',mode:'West',recipe:'PM',hint:'Choose a Cherry to set the drop lane. Deliver both sweets.'},
 {name:'Bell School',mode:'South',recipe:'C',seal:true,hint:'Call the bell before shooting. Flip near the gold tip.'},
 {name:'Glacier Pin',mode:'North',recipe:'B',hint:'The ice peg kicks Blu sideways. Save your nudge for the catch.'},
 {name:'Cold Conveyor',mode:'West',recipe:'FB',travel:33,hint:'The box slides sideways. Watch its direction before flipping.'},
 {name:'Mint Draft',mode:'West',recipe:'M',wind:-184,supports:[[114,138],[138,183]],hint:'The draft blows left. Nudge right as the candy starts falling.'},
 {name:'Copper Gate',mode:'East',recipe:'K',postTop:315,hint:'Clear the tall peppermint gate with a late flip.'},
 {name:'Ribbon Express',mode:'South',recipe:'PC',speed:75,travel:48,hint:'The paddle rolls faster. Time two deliveries to the moving box.'},
 {name:'Frosted Seal',mode:'North',recipe:'F',seal:true,wind:40,hint:'Call the bell. Catch Floss after the peg, then flip from the gold tip.'},
 {name:'The Grand Assortment',mode:'East',recipe:'KMB',seal:true,travel:36,speed:65,postTop:338,hint:'Pack three candies across the gate. Earn a called bell on at least one.'}
];
