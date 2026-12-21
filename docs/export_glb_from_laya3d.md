# 从极氪 App 的 Laya3D 场景导出 3D 模型（GLB）

本文说明如何把极氪 App 本地缓存的 Laya3D 场景，导出成集成可直接加载的
`zeekr_<车型>.glb`。**目前仓库内提供了 001（`DC1E`）与 7X（`CX1E`）的 viewer**；
其它车型的 Laya3D 资源目录也在，可按同一流程导出。

> 适用范围：个人本地 Home Assistant 使用。极氪 App 的模型资源为专有资产，
> 请勿把导出的 GLB 随仓库再分发（见文末版权说明）。

---

## 一、前提：拿到 Laya3D 场景资源

极氪 App 把 3D 资源缓存在手机存储（或抓包得到的目录）里，典型结构：

```text
<app 数据目录>/files/laya3D/prod/
├── laya2gltf.html               Laya3D → glTF 转换器（本地工具）
├── index.html / index_001.html  官方 viewer 页面（参考用）
├── three.module.js / GLTFExporter.js
├── json/config_*.json           车型 3D 展示配置（部件名/动画参数，见第五节）
└── resources/car/<车型>/
    └── <车型>fab/
        ├── <车型>_WG.lh          外观（车身）+ <车型>_WG@0.lh
        ├── <车型>_INS.lh         内饰 + <车型>_INS@0.lh
        └── <车型>_Tire_*.lh      各轮毂样式
```

示例（001）：

```text
resources/car/001/001fab/001_WG.lh        # 外观
resources/car/001/001fab/001_INS.lh       # 内饰
resources/car/001/001fab/001_Tire_*.lh    # 轮毂（19 / guangren / huanying / shexian / wolun / xingnengban）
```

**注意**：`resources/car/` 下同一台车常有多个年款/配置目录（001：
`001` / `00124` / `00125` / `00126` / `00126_new`；7X：`7X` / `7X26` / `7XA2` /
`7XA2_new`）。按你车上的年款选择对应目录即可——文件名前缀随目录名变化
（例如 `00126_INS.lh`）。它们的 viewer 可以共用，导出时对齐目录名即可。

> 如果资源在手机上，需要先拷贝到本机，例如
> `D:\com.zeekrlife.mobile\files\laya3D\prod`。

> **v28 多车型默认导出：** 页面的车型下拉 (`#modelSelect`) 会按官方映射自动附加内饰与轮毂；
> 订单配置随车型联动：001 使用 curated 实际订单配置（车漆 / 轮毂 / 撞色车顶 / 内饰 / 卡钳），
> 其他车型使用官方 `defaultCodes` 的默认车漆、轮毂与内饰选项（由内嵌 schema 提供选项与默认值）。
> 车漆通过目标对象材质覆盖、内饰通过官方贴图路径覆盖；更复杂的隐藏/电子件/踏板/卡钳等官方动作尚未实现。
> 官方 dump 没有 00927 资产或配置，只有 00926。

---

## 二、导出步骤（通用，001 / 7X 相同）

1. **在 `prod/` 目录起本地 HTTP 服务**（不能用 `file://`，否则浏览器会拦截
   `fetch` 资源）：

   ```powershell
   cd D:\com.zeekrlife.mobile\files\laya3D\prod
   python -m http.server 8765
   ```

2. **用桌面版 Chrome / Edge 打开**（需要 WebGL）：

   ```text
   http://localhost:8765/laya2gltf.html
   ```

3. **在顶部「车型」下拉菜单选择车型**（例如 `001` / `007` / `7X26` / `cc1e`）：
   选择后会自动填入 `#path` 并加载场景，不再有快捷路径按钮、加载按钮或附加 prefab 输入。
   高级用法可在「路径」输入框修改 `.lh` 路径后按 Enter/失焦自动加载。

4. **订单配置会按所选车型联动**：
   - 001：显示实际订单配置（车漆 / 轮毂 / 撞色车顶 / 内饰 / 卡钳）；
   - 其他支持车型：显示该车型官方默认的车漆 / 轮毂 / 内饰选项（卡钳/撞色车顶项隐藏）；
   - 修改任一订单选项后自动重新加载场景。

5. 等日志出现「就绪。节点数: N」后，点 **「导出 GLB」**，文件名填：

   ```text
   zeekr_001.glb
   ```

   （7X 用 `zeekr_7x.glb`。）

6. **把导出的 GLB 放到集成内置的 www 目录**（不再复制到 `/config/www/`）：

   ```text
   /config/custom_components/zeekr_custom/www/model/zeekr_001/zeekr_001.glb
   /config/custom_components/zeekr_custom/www/model/zeekr_001/zeekr_001_wheels.glb     （可选：轮毂）
   /config/custom_components/zeekr_custom/www/model/zeekr_001/zeekr_001_interior.glb   （可选：内饰）
   ```

   viewer 先尝试 `zeekr_001.glb`，找不到再尝试 `zeekr_001.gltf`。轮毂/内饰为可选
   独立 GLB，加载失败不影响主模型。

---

## 三、7X 与 001 的差异（参考）

| 项目 | 001（`DC1E`） | 7X（`CX1E`） |
|---|---|---|
| 外观 `.lh` | `001_WG.lh` | `7X_WG.lh` |
| 内饰 `.lh` | `001_INS.lh` | `7X_INS.lh` |
| 轮毂 `.lh` | `001_Tire_*` | `7X_Tire_*` |
| viewer 页面 | `www/model/zeekr_001/index.html` | `www/model/zeekr_7x/index.html` |
| 主 GLB 名字 | `zeekr_001.glb` | `zeekr_7x.glb` |
| 可动部件命名 | `lf_door` / `trunk_cheqi` / `car_body_yinqingai` / … | `Door_LF` / `Trunk` / `Hood` / … |

001 的 viewer 已适配 001 的部件命名与 001 材质重涂；7X 的 viewer 用 7X 命名。
**导出的 GLB 只要放到对应 viewer 目录即可**，不需要修改 viewer。

---

## 四、常见问题

- **`laya2gltf.html` 提示「未找到场景」/ fetch 失败**：确认是从 HTTP 服务
  （`http://localhost:8765/...`）打开，而不是 `file://`；确认 `resources/...`
  路径与输入框一致。
- **导出很慢 / 卡住**：`.ktx` 贴图会被跳过（本工具不解析 ktx），其余贴图转成
  PNG 嵌入；模型面数多时导出会占较多内存，耐心等待。
- **viewer 里模型朝向不对**：`index.html` 有 `?ry=<角度>` 参数可调（001 viewer
  默认 `ry=270`）。改默认值 → 改 `index.html` 里 `params.get("ry") || "270"`。
- **导出后文件太大**：可只导出外观（WG），轮毂/内饰按需另外导出；或后续用
  Draco 压缩（viewer 目前未启用 Draco，需要额外加载 decoder）。
- **`laya2gltf.html` 只对得上外观**：这是个人自用的精简工具，能导出网格/材质，
  可能与 App 原始渲染有出入。viewer 里做了一轮材质重涂（车漆/灯/玻璃/轮毂）
  来贴近真实观感；参考 `www/<车型>/model/index.html` 的 `restyle*Material`。

---

## 五、3D 展示配置 `json/config_*.json`（进阶）

`prod/json/` 下的 `config_<hash>.json` 是极氪 App 的**车型 3D 展示配置**，与
viewer 的「状态 → 部件动画」直接相关。顶层结构：

| key | 含义 |
|---|---|
| `ActionList` | 各车型动作参数：`door001` / `glass001` / `cover001` / `mirror00124` / `waiguan001` / `ins001` … |
| `DataList` | 按车型的映射：`doorObjs` / `glassObjs`（部件名）、`status`（状态→部件动作） |
| `DataLight` | 灯光动作（`lock001` / `unlockOrCloseTrunk001` / `lookfor001` …） |
| `MotionList` | 相机参数（distance / targetPos / rotationYAxis …） |
| `ProjectList` | 每车型项目配置（`initPrefab`=外观、`nextPrefab`=内饰、ambient/reflection） |
| `MotionVehicleList` | 整车视角 / 车窗材质（`upWindowName`、`windowStartAlpha` …） |

001 的 `ActionList.door001` 片段（官方参数）：

```jsonc
Door_LF001: Rotation open y=120, close y=180
Door_RF001: Rotation open y=240, close y=180
Door_RB001: Rotation open y=240, close y=180
Door_LB001: Rotation open y=120, close y=180
Hood001:    Rotation open x=-60, close x=0
Trunk001:   Rotation open x=60,  close x=0
```

`DataList['001']['status']` 把展示状态映射到部件动作，例如
`door1Status → Door_LF001`、`window1Status → Glass_LF001`、
`frontHoodStatus → Hood001`、`rearTrunkStatus → Trunk001`。

这些参数可用于校准 viewer 的 `applyModelState` 角度/位移与相机视角（需要按
viewer 自身的坐标约定换算出符号/朝向）。

---

## 六、版权说明

极氪 App 的 3D 模型资源为专有资产。从用户自己手机缓存 / 抓包得到的模型，仅可
用于**个人本地 Home Assistant 展示**，**不要把 GLB 提交到本仓库**。本仓库只
包含 viewer 页面与集成代码，不含任何 GLB（7X 的 `zeekr_7x.glb` 也应留在本地
`custom_components/zeekr_custom/www/model/zeekr_7x/`，不入库）。
