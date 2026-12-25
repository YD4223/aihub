@echo off
chcp 65001 >nul
echo ==========================================
echo   AI工具导航站 - 本地数据更新
echo   %date% %time%
echo ==========================================
echo.
echo   一条命令完成：工具抓取(GitHub) ^-^> 资讯抓取(RSS) ^-^> 清理 30 天前旧资讯
echo   数据直接写入 Supabase，无需 git commit / push
echo.

cd /d "C:\Users\Lenovo\WorkBuddy\20260407193651"
call npm run update

echo.
echo ==========================================
echo   更新结束，退出码: %errorlevel%
echo   %date% %time%
echo ==========================================
pause
