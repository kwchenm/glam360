# Glam360 百變穿搭

手機就能玩的 3D 換裝與化妝遊戲。拖曳旋轉 360°，搭配髮型、妝容、衣服與配件，挑戰每日主題、拿造型評分，再把造型卡、360° 影片或造型代碼分享給朋友。

**線上玩：** https://kwchenm.github.io/glam360/

## 特色

- 100 多件單品（上衣、下身、洋裝、外套、鞋襪、配件），每件可換顏色、圖案與材質
- 髮型、瀏海、髮色、挑染，加上完整的妝容系統
- 20 套靈感造型、每日主題挑戰與造型評分
- 造型卡（1080×1920）、360° 影片、造型代碼與分享連結
- 衣櫥收藏、復原與重做；造型只存在你的瀏覽器裡，沒有帳號

## 技術

純靜態網站，沒有建置步驟：`index.html` 加上 `js/` 底下的 ES modules。3D 使用 [Three.js](https://threejs.org/) r170（由 jsDelivr 載入）。角色的身體與臉部是以 Gemini 生成的角色圖，經免費的圖轉 3D 工具與 Blender 整理出的模型與貼圖，放在 `assets/`（`doll.bin`、`doll_skin.webp`、`doll_face.webp`）。衣服、髮型、妝容與配件仍由程式生成。

## 本機執行

ES modules 需要透過 http 開啟，不能直接點兩下 index.html：

    python -m http.server 8000

然後打開 http://localhost:8000/
