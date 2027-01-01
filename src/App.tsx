import { lazy, Suspense } from "react";
import { PublicFrame } from "@/platform/PublicFrame";
import { Navigate, Route, Routes } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HubPage } from "@/platform/HubPage";
import { SubjectPage } from "@/platform/SubjectPage";
import { RulesPage, FeedbackPage, ThanksPage } from "@/platform/HubPages";
import { AtlasPage } from "@/platform/AtlasPage";
import { SupportPage } from "@/platform/SupportPage";
import { UpdatesPage } from "@/platform/UpdatesPage";
import { MyPage } from "@/platform/MyPage";
import { DailyPage } from "@/platform/DailyPage";
import { HuaPage } from "@/games/hlgx/HuaPage";
import { LegacyRankRedirect, RankPage } from "@/platform/RankPage";
import { YlgyPage } from "@/games/ylgy/YlgyPage";
import { FlglPage } from "@/games/flgl/FlglPage";
import { PlgpPage } from "@/games/plgp/PlgpPage";
import { LlgsPage } from "@/games/llgs/LlgsPage";
import { MlgxPage } from "@/games/mlgx/MlgxPage";
import { ClgzPage } from "@/games/clgz/ClgzPage";
import { NotFoundPage } from "@/platform/NotFoundPage";

const Campus = lazy(() => import("@/games/campus/Campus"));

export default function App() {
    return (
        <TooltipProvider delayDuration={200}>
            <PublicFrame>{location => (
            <Routes location={location}>
                <Route path="/" element={<HubPage />} />
                <Route path="/campus/:id" element={<Suspense fallback={<p className="p-8">正在准备…</p>}><Campus /></Suspense>} />
                <Route path="/subject/:key" element={<SubjectPage />} />
                <Route path="/hlgx/atlas" element={<AtlasPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route path="/updates" element={<UpdatesPage />} />
                <Route path="/me" element={<MyPage />} />
                <Route path="/daily" element={<DailyPage />} />
                <Route path="/rules" element={<RulesPage />} />
                <Route path="/feedback" element={<FeedbackPage />} />
                <Route path="/thanks" element={<ThanksPage />} />
                <Route path="/hlgx/hua" element={<HuaPage />} />
                <Route path="/rank" element={<RankPage />} />
                <Route path="/rank/:game" element={<RankPage />} />
                <Route path="/hlgx/rank" element={<LegacyRankRedirect />} />
                <Route path="/ylgy" element={<YlgyPage />} />
                {/* v1.4.9: 缩写改名 ws→ylgy, 旧链接 /ws 重定向兼容 */}
                <Route path="/ws" element={<Navigate to="/ylgy" replace />} />
                {/* v2.5.6: 错了个字暂时关闭维护, 直达链接显示维护提示页 */}
                <Route path="/clgz" element={<ClgzPage />} />
                {/* v1.0.0 / 平台 v2.6.0: 第四款游戏「分了个类」上线 */}
                <Route path="/flgl" element={<FlglPage />} />
                {/* v1.0.0 / 平台 v2.7.0: 第五款游戏「配了个平」上线 */}
                <Route path="/plgp" element={<PlgpPage />} />
                <Route path="/llgs" element={<LlgsPage />} />
                {/* v0.9.0 内测: 默了个写(题库审定中, 未上主界面) */}
                <Route path="/mlgx" element={<MlgxPage />} />
                <Route path="/admin" element={<Navigate to="/" replace />} />
                <Route path="*" element={<NotFoundPage />} />
            </Routes>
            )}</PublicFrame>
            <Toaster position="top-center" richColors />
        </TooltipProvider>
    );
}
