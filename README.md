# 武汉生物工程学院校园建模总项目

这是为 GitHub 整理的本地上传包，保留核心 Blender 项目、当前校园数字孪生网页、参考图库和核对数据。原始 `D:\outputs` 中的视频成片、独立预览图、重复的 ZIP 导出包及重复的散放 `details`/`photos` 副本未纳入，避免把渲染产物和重复资料混进源项目。

## 目录内容

- `Blender/Wuhan-campus-VR-refined.blend` 是当前主场景，文件修改时间为 2026-12-11。
- `Blender/versions/` 保留其余 12 个阶段/专项 `.blend` 文件，作为可选历史场景。
- `Web/校园数字孪生-外观校正版/` 包含网页入口、模型资源、实景资料页和校园点位校核页。
- `References/campus-reference/` 保存校园地图、细节图和参考照片。它与原目录散放的 `details`、`photos` 文件逐文件校验一致，因此只打包了一份。
- `Data/` 保存 VR 点位核对表和逐栋外观核对表。

## 验证与注意事项

- 主 Blender 场景已用 Blender 5.3.0 在后台成功打开，场景中有 4 个 Scene、12,251 个对象和 452 个材质。
- 检查主场景的图片/库引用时没有发现缺失的外部依赖。
- 逐栋表的 131 项目前全部仍为“待核对”。文件中记录 720 云访问返回 502，上传 GitHub 不会改变模型的实景核验状态。
- 尚未逐帧检查宣传视频，也未逐个打开其余阶段 Blender 文件。
- 目录中的参考图片、模型数据和网页资源没有附带授权说明。公开仓库前请确认有权公开这些素材。当前包没有替项目添加许可证。

## GitHub 上传

主 `.blend` 文件约 220 MB，超过 GitHub 普通 Git 单文件 100 MiB 限制，因此已在 `.gitattributes` 中设为 Git LFS 跟踪。请安装并配置 Git LFS，再用 GitHub Desktop 或 Git 命令行上传。Git LFS 可用额度取决于 GitHub 账户方案。

在此目录打开终端后运行：

```powershell
git lfs install
git init
git add .
git commit -m "Add Wuhan campus modeling project"
git branch -M main
git remote add origin https://github.com/你的账号/你的仓库.git
git push -u origin main
```

请先在 GitHub 创建空仓库，再将上面远端地址替换为自己的仓库地址。不要把本包外层 ZIP 当作 Git 仓库内容上传。
