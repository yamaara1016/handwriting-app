import './style.css'

//ホーム画面
const homeScreen = document.getElementById("home-screen") as HTMLDivElement;
const addNotebookButton = document.getElementById("add-notebook-button") as HTMLButtonElement;
const notebookList = document.getElementById("notebook-list") as HTMLDivElement;

// 編集画面
const editorScreen = document.getElementById("editor-screen") as HTMLDivElement;
const homeButton = document.getElementById("home-button") as HTMLButtonElement;
const prevPageButton = document.getElementById("prev-page-button") as HTMLButtonElement;
const nextPageButton = document.getElementById("next-page-button") as HTMLButtonElement;
const addPageButton = document.getElementById("add-page-button") as HTMLButtonElement;
const pageLabel = document.getElementById("page-label") as HTMLSpanElement;
const deletePageButton = document.getElementById("delete-page-button") as HTMLButtonElement;
const board = document.getElementById("board") as HTMLCanvasElement;
const penToolsButton = document.getElementById("pen-tools-button") as HTMLButtonElement;
const penToolsBox = document.getElementById("pen-tools-box") as HTMLDivElement;
const shapeToolsButton = document.getElementById("shape-tools-button") as HTMLButtonElement;
const shapeToolsBox = document.getElementById("shape-tools-box") as HTMLDivElement;
const colorPicker = document.getElementById("color-picker") as HTMLInputElement;
const penButton = document.getElementById("pen-button") as HTMLButtonElement;
const markerButton = document.getElementById("marker-button") as HTMLButtonElement;
const eraserButton = document.getElementById("eraser-button") as HTMLButtonElement;
const clearButton = document.getElementById("clear-button") as HTMLButtonElement;
const tapeButton = document.getElementById("tape-button") as HTMLButtonElement;
const tapeToggleButton = document.getElementById("tape-toggle-button") as HTMLButtonElement;
const selectButton = document.getElementById("select-button") as HTMLButtonElement;
const widthSlider = document.getElementById("width-slider") as HTMLInputElement;
const widthValue = document.getElementById("width-value") as HTMLSpanElement;
const undoButton = document.getElementById("undo-button") as HTMLButtonElement;
const lineButton = document.getElementById("line-button") as HTMLButtonElement;
const rectButton = document.getElementById("rect-button") as HTMLButtonElement;
const circleButton = document.getElementById("circle-button") as HTMLButtonElement;
const triangleButton = document.getElementById("triangle-button") as HTMLButtonElement;

editorScreen.style.display = "none";
penToolsBox.style.display = "none";
shapeToolsBox.style.display = "none";

const ctx = board.getContext("2d")!;
const ignoredPointers = new Set<number>();

let isDrawing = false;
let tapeVisible = true;
let penToolsButtonClick = false;
let shapeToolsButtonClick = false;

let lateX = 0;
let lateY = 0;

let tool: "pen" | "marker" | "eraser" | "tape" | "line" | "select" | "rect" | "circle" | "triangle" = "pen";

let width = 2;

let lateMidX = 0;
let lateMidY = 0;

let scale: number = 1;
let offsetX: number = 0;
let offsetY: number = 0;

const pointers = new Map<number, { x: number, y: number}>();
let lastPinchDistance: number = 0;
let lastCenterX: number = 0;
let lastCenterY: number = 0;

type points = { x: number; y: number }[];
type Stroke = { points: points, color: string, width: number, tool: "pen" | "marker" | "eraser" | "tape" | "line" | "rect" | "circle" | "triangle"};
let strokes: Stroke[] = [];
let currentStroke: Stroke | null = null;

type Notebook = { name: string, pages: Stroke[][]};
let first_note: Notebook = { name: "fist_note", pages: [[]]};
let notebooks: Notebook[] = [first_note];
let currentNotebookIndex = 0;
let currentPageIndex = 0;

let selectStart: { x: number, y: number } | null = null;
let selectEnd: { x: number, y:number } | null = null;
let selectedStroke: Stroke[] = [];
let isMovingSelection = false;
let lastSelectX = 0;
let lastSelectY = 0;

strokes = notebooks[currentNotebookIndex].pages[currentPageIndex];

const saved = localStorage.getItem("notebooks");
if (saved) notebooks = JSON.parse(saved);
strokes = notebooks[currentNotebookIndex].pages[currentPageIndex]
redraw();

// ノートのボタンを追加する関数============
function refreshNotebookList() {
  notebookList.innerHTML = "";
  notebooks.forEach((notebook, index) => {
    const span = document.createElement("span");
    const button = document.createElement("button");
    const del_button = document.createElement("button");
    button.textContent = notebook.name;
    del_button.textContent = "削除";

    button.addEventListener("click", () => {
      openNotebook(index);
    });

    del_button.addEventListener("click", () => {
      if (notebooks.length === 1) return;
      notebooks.splice(index, 1);
      refreshNotebookList();
      localStorage.setItem("notebooks", JSON.stringify(notebooks));
    });

    span.appendChild(button);
    span.appendChild(del_button);
    notebookList.appendChild(span);
  })
}
// =====================================

// ノートを開く関数=======================
function openNotebook(index: number) {
  currentNotebookIndex = index;
  currentPageIndex = 0;
  homeScreen.style.display = "none";
  editorScreen.style.display = "";
  board.width = board.clientWidth;
  board.height = board.clientHeight;
  showPage();
}
// ======================================

// ページ切り替え関数=====================
function showPage() {
  strokes = notebooks[currentNotebookIndex].pages[currentPageIndex];
  pageLabel.textContent = `${currentPageIndex + 1} / ${notebooks[currentNotebookIndex].pages.length}`;
  redraw();
}
// =====================================

// 座標の変換関数========================
function toCanvasX(screenX: number) {
  return (screenX - offsetX) / scale;
}

function toCanvasY(screenY: number) {
  return (screenY - offsetY) / scale;
}
// ======================================

// 描画==================================

// 描きなおす関数=========================
function redraw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, board.width, board.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  const stroke = strokes
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = "#dde7f3";
  ctx.lineWidth = 1 / scale;
  const top = -offsetY / scale;
  const bottom = (board.height - offsetY) / scale;
  const startY = Math.floor(top / 40) * 40;
  for (let y = startY; y < bottom; y += 40) {
    ctx.beginPath();
    ctx.moveTo(-offsetX / scale, y);
    ctx.lineTo((board.width - offsetX) / scale, y);
    ctx.stroke();
  }
  for (const s of stroke){
    if (!tapeVisible && s.tool === "tape") continue;
    drawStroke(s);
  }
  if (selectStart && selectEnd) {
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 1 / scale;
    ctx.setLineDash([6 / scale, 4 / scale]);
    ctx.strokeRect(selectStart.x, selectStart.y, selectEnd.x - selectStart.x, selectEnd.y - selectStart.y);
    ctx.setLineDash([]);
  }
  localStorage.setItem("notebooks", JSON.stringify(notebooks));
}

// ======================================

// 線を書く関数===========================
function drawStroke(s: Stroke) {
  lateX = s.points[0].x;
  lateY = s.points[0].y;
  lateMidX = s.points[0].x;
  lateMidY = s.points[0].y;

  ctx.beginPath();
  ctx.moveTo(lateMidX, lateMidY);
  for (const p of s.points){
    ctx.globalCompositeOperation = "source-over";
    const x = p.x;
    const y = p.y;
    const color = s.color;
    const lineWidth = s.width;
    const tool = s.tool;
    const midX = (lateX + x) / 2;
    const midY = (lateY + y) / 2;
    const width = s.points[s.points.length - 1].x - s.points[0].x;
    const height = s.points[s.points.length - 1].y - s.points[0].y;
    const centerX = (s.points[0].x + s.points[s.points.length - 1].x) / 2;
    const centerY = (s.points[0].y + s.points[s.points.length - 1].y) / 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.globalAlpha = 1;

    if (tool === "pen") {
      ctx.globalCompositeOperation = "source-over";
      ctx.lineCap = "round";
    }
    if (tool === "marker") {
      ctx.globalCompositeOperation = "source-over";
      ctx.lineCap = "round"
      ctx.globalAlpha = 0.35;
    }
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
    }
    if (tool === "tape") {
      ctx.strokeStyle = "rgba(255, 80, 80, 1)";
    }
    if (tool === "line") {
      ctx.globalCompositeOperation = "source-over";
      ctx.moveTo(s.points[0].x, s.points[0].y);
      ctx.lineTo(s.points[s.points.length - 1].x, s.points[s.points.length - 1].y);
      ctx.stroke();
      return;
    }
    if (tool === "rect") {
      ctx.globalCompositeOperation = "source-over";
      ctx.rect(s.points[0].x, s.points[0].y, width, height);
      ctx.stroke();
      return;
    }
    if (tool === "circle") {
      ctx.beginPath();
      ctx.globalCompositeOperation = "source-over";
      const radiusX = Math.abs(width / 2);
      const radiusY = Math.abs(height / 2); 
      ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }
    if (tool === "triangle") {
      ctx.globalCompositeOperation = "source-over";
      ctx.moveTo(centerX, s.points[0].y);
      ctx.lineTo(s.points[0].x, s.points[s.points.length - 1].y);
      ctx.moveTo(s.points[0].x, s.points[s.points.length - 1].y);
      ctx.lineTo(s.points[s.points.length- 1].x, s.points[s.points.length - 1].y);
      ctx.moveTo(s.points[s.points.length- 1].x, s.points[s.points.length - 1].y);
      ctx.lineTo(centerX, s.points[0].y);
      ctx.stroke();
      return;
    }
    ctx.quadraticCurveTo(lateX, lateY, midX, midY);

    lateX = x;
    lateY = y;
    lateMidX = midX;
    lateMidY = midY;
  }
  ctx.stroke();
}
// ======================================

board.addEventListener("pointerdown", (e) => {
  if (e.width > 60) {
    ignoredPointers.add(e.pointerId);
    return;
  }
  if (tool === "select") {
    const x = toCanvasX(e.offsetX);
    const y = toCanvasY(e.offsetY);
    if (selectStart && selectEnd && selectedStroke.length > 0 &&
      x >= Math.min(selectStart.x, selectEnd.x) && x <= Math.max(selectStart.x, selectEnd.x) &&
      y >= Math.min(selectStart.y, selectEnd.y) && y <= Math.max(selectStart.y, selectEnd.y)) {
        isMovingSelection = true;
        lastSelectX = x;
        lastSelectY = y;
      } else {
        selectStart = { x: x, y: y};
        selectEnd = { x: x, y: y};
        selectedStroke = [];
      }
    redraw();
    return;
  }
  isDrawing = true;
  pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (pointers.size === 2) {
    currentStroke = null;
    isDrawing = false;
    redraw();
    return;
  }
  lateX = toCanvasX(e.offsetX);
  lateY = toCanvasY(e.offsetY);
  lateMidX = toCanvasX(e.offsetX);
  lateMidY = toCanvasY(e.offsetY);
  currentStroke = {
    points: [{ x:  toCanvasX(e.offsetX), y: toCanvasY(e.offsetY)}],
    color: colorPicker.value,
    width: width,
    tool: tool,
  };
});

board.addEventListener("pointermove", (e) => {
  if (e.width > 60) return;
  if (ignoredPointers.has(e.pointerId)) return;
  if (tool === "select") {
    const x = toCanvasX(e.offsetX);
    const y = toCanvasY(e.offsetY);
    if (isMovingSelection) {
      const dx = x - lastSelectX;
      const dy = y - lastSelectY;
      for (const s of selectedStroke) {
        for (const p of s.points) {
          p.x += dx;
          p.y += dy;
        }
      }
      if (selectStart) {
        selectStart.x += dx;
        selectStart.y += dy;
      }
      if (selectEnd) {
        selectEnd.x += dx;
        selectEnd.y += dy;
      }
      lastSelectX = x;
      lastSelectY = y;
    } else {
      selectEnd = { x: x, y: y };
    }
    redraw();
    return;
  }
  pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  if (pointers.size === 2) {
    const [p1, p2] = [...pointers.values()];
    const distance = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const centerX = (p2.x + p1.x) / 2;
    const centerY = (p2.y + p1.y) / 2;
    if (lastPinchDistance !== 0) {
      const factor = distance / lastPinchDistance;
      const canvasX = toCanvasX(centerX);
      const canvasY = toCanvasY(centerY);
      scale *= factor;
      offsetX = centerX - canvasX * scale;
      offsetY = centerY - canvasY * scale;
      offsetX += centerX - lastCenterX;
      offsetY += centerY - lastCenterY;
    };
    lastPinchDistance = distance;
    lastCenterX = centerX;
    lastCenterY = centerY;
    redraw();
    return;
  }
  if (!isDrawing) return;
  ctx.globalAlpha = 1;
  ctx.lineWidth = width;
  if (tool === "pen") {
    ctx.globalCompositeOperation = "source-over";
    ctx.lineCap = "round";
  }
  if (tool === "marker") {
    ctx.globalCompositeOperation = "source-over";
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.35;
  }
  if (tool === "eraser") {
    ctx.globalCompositeOperation = "destination-out";
  }
  const points = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const p of points){
    currentStroke?.points.push({ x: toCanvasX(p.offsetX), y: toCanvasY(p.offsetY)});
    redraw();
    if (currentStroke) drawStroke(currentStroke);
  }
});

board.addEventListener("pointerup", (e) => {
  if (ignoredPointers.has(e.pointerId)) {
    ignoredPointers.delete(e.pointerId);
    return;
  }
  if (tool === "select" && selectStart && selectEnd) {
    const left = Math.min(selectStart.x, selectEnd.x);
    const right = Math.max(selectStart.x, selectEnd.x);
    const top = Math.min(selectStart.y, selectEnd.y);
    const buttom = Math.max(selectStart.y, selectEnd.y);
    selectedStroke = strokes.filter((s) => s.points.every((p) => p.x >= left && p.x <= right && p.y >= top && p.y <= buttom))
  }
  pointers.delete(e.pointerId);
  isMovingSelection = false;
  lastPinchDistance = 0;
  lastCenterX = 0;
  lastCenterY = 0;
  isDrawing = false;
  if (currentStroke) strokes.push(currentStroke);
  currentStroke = null;
  localStorage.setItem("notebooks", JSON.stringify(notebooks));
});

// =========================================

// 新規ノートの追加ボタン=====================
addNotebookButton.addEventListener("click", () => {
  const name = prompt("ノートの名前");
  if (!name) return;
  const new_note: Notebook = { name: name, pages: [[]] };
  notebooks.push(new_note);
  refreshNotebookList();
  localStorage.setItem("notebooks", JSON.stringify(notebooks));
});
// =========================================

// ホームボタン==============================
homeButton.addEventListener("click", () => {
  homeScreen.style.display = "";
  editorScreen.style.display = "none";
  refreshNotebookList();
});
// =========================================

// 前のページ================================
prevPageButton.addEventListener("click", () => {
  if (currentPageIndex > 0) {
    currentPageIndex--;
    showPage();
  }
});
// =========================================

// 次のページ================================
nextPageButton.addEventListener("click", () => {
  if (currentPageIndex < notebooks[currentNotebookIndex].pages.length - 1) {
    currentPageIndex++;
    showPage();
  }
});
// =========================================

// ページ追加================================
addPageButton.addEventListener("click", () => {
  notebooks[currentNotebookIndex].pages.push([]);
  currentPageIndex = notebooks[currentNotebookIndex].pages.length - 1;
  showPage();
});
// =========================================

// ページ削除================================
deletePageButton.addEventListener("click", () => {
  if (notebooks[currentNotebookIndex].pages.length === 1) return;
  notebooks[currentNotebookIndex].pages.splice(currentPageIndex, 1);
  if (currentPageIndex > 0) currentPageIndex--;
  pageLabel.textContent = `${currentPageIndex + 1} / ${notebooks[currentNotebookIndex].pages.length}`;
  showPage();
});
// =========================================

// ボードイベント============================
board.addEventListener("wheel", (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.1 : 0.9;
  const canvasX = toCanvasX(e.offsetX);
  const canvasY = toCanvasY(e.offsetY);
  scale *= factor;
  offsetX = e.offsetX - canvasX * scale;
  offsetY = e.offsetY - canvasY * scale;
  redraw();
}, { passive: false});

board.addEventListener("pointercancel", (e) => {
  pointers.delete(e.pointerId);
  lastPinchDistance = 0;
  lastCenterX = 0; 
  lastCenterY = 0;
  isDrawing = false;
  currentStroke = null;
  redraw();
});
// =========================================

// ペンツール================================
penToolsButton.addEventListener("click", () => {
  penToolsButtonClick = !penToolsButtonClick;
  penToolsBox.style.display = penToolsButtonClick ? "" : "none";
});
// ペン=====================================
penButton.addEventListener("click", () => {
  tool = "pen";
  penButton.classList.add("active");
  markerButton.classList.remove("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.remove("active");
  selectButton.classList.remove("active");
  lineButton.classList.remove("active");
  rectButton.classList.remove("active");
  triangleButton.classList.remove("active");
  circleButton.classList.remove("active");
});
// =========================================

// マーカー==================================
markerButton.addEventListener("click", () => {
  tool = "marker";
  penButton.classList.remove("active");
  markerButton.classList.add("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.remove("active");
  selectButton.classList.remove("active");
  lineButton.classList.remove("active");
  rectButton.classList.remove("active");
  triangleButton.classList.remove("active");
  circleButton.classList.remove("active");
});
// =========================================

// テープ====================================
tapeButton.addEventListener("click", () => {
  tool = "tape";
  penButton.classList.remove("active");
  markerButton.classList.remove("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.add("active");
  selectButton.classList.remove("active");
  lineButton.classList.remove("active");
  rectButton.classList.remove("active");
  triangleButton.classList.remove("active");
  circleButton.classList.remove("active");
});
// =========================================

// テープ表示/非表示==========================
tapeToggleButton.addEventListener("click", () => {
  tapeVisible = !tapeVisible;
  if (tapeVisible) {
    tapeToggleButton.classList.add("active");
  } else {
    tapeToggleButton.classList.remove("active");
  }
  redraw();
});
// =========================================

// 図形ボタン================================
shapeToolsButton.addEventListener("click", () => {
  shapeToolsButtonClick = !shapeToolsButtonClick;
  shapeToolsBox.style.display = shapeToolsButtonClick ? "" : "none";
});
// =========================================

// 直線ボタン================================
lineButton.addEventListener("click", () => {
  tool = "line";
  penButton.classList.remove("active");
  markerButton.classList.remove("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.remove("active");
  selectButton.classList.remove("active");
  lineButton.classList.add("active");
  rectButton.classList.remove("active");
  triangleButton.classList.remove("active");
  circleButton.classList.remove("active");
});
// =========================================

// 四角ボタン================================
rectButton.addEventListener("click", () => {
  tool = "rect";
  penButton.classList.remove("active");
  markerButton.classList.remove("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.remove("active");
  selectButton.classList.remove("active");
  lineButton.classList.remove("active");
  rectButton.classList.add("active");
  triangleButton.classList.remove("active");
  circleButton.classList.remove("active");
});
// =========================================

// 三角ボタン================================
triangleButton.addEventListener("click", () => {
  tool = "triangle";
  penButton.classList.remove("active");
  markerButton.classList.remove("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.remove("active");
  selectButton.classList.remove("active");
  lineButton.classList.remove("active");
  rectButton.classList.remove("active");
  triangleButton.classList.add("active");
  circleButton.classList.remove("active");
});
// =========================================

// 丸ボタン==================================
circleButton.addEventListener("click", () => {
  tool = "circle";
  penButton.classList.remove("active");
  markerButton.classList.remove("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.remove("active");
  selectButton.classList.remove("active");
  lineButton.classList.remove("active");
  rectButton.classList.remove("active");
  triangleButton.classList.remove("active");
  circleButton.classList.add("active");
});
// =========================================

// 選択ツール================================
selectButton.addEventListener("click", () => {
  tool = "select";
  penButton.classList.remove("active");
  markerButton.classList.remove("active");
  eraserButton.classList.remove("active");
  tapeButton.classList.remove("active");
  selectButton.classList.add("active");
  lineButton.classList.remove("active");
  rectButton.classList.remove("active");
  triangleButton.classList.remove("active");
  circleButton.classList.remove("active");
});
// =========================================

// 消しゴム==================================
eraserButton.addEventListener("click", () => {
  tool = "eraser";
  penButton.classList.remove("active");
  markerButton.classList.remove("active");
  eraserButton.classList.add("active");
  tapeButton.classList.remove("active");
  lineButton.classList.remove("active");
  rectButton.classList.remove("active");
  triangleButton.classList.remove("active");
  circleButton.classList.remove("active");
});
// =========================================

// 全消し====================================
clearButton.addEventListener("click", () => {
  ctx.clearRect(0, 0, board.width, board.height);
  strokes.length = 0;
  redraw();
});
// =========================================

// スライダー================================
widthSlider.addEventListener("input", () => {
  width = Number(widthSlider.value);

  // スライダー文字============================
  widthValue.textContent = widthSlider.value;
  // =========================================
});

// 戻るボタン==================================
undoButton.addEventListener("click", () => {
  strokes.pop();
  redraw();
});
// ===========================================

let lastTouchEnd = 0;
document.addEventListener("touchend", (e)=> {
  const now = Date.now();
  if (now - lastTouchEnd <= 300) {
    e.preventDefault();
  }
  lastTouchEnd = now;
}, { passive: false});

refreshNotebookList();