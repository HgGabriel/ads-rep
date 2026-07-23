import { useAuth } from "../../context/ContextAuth";
import {
  Box,
  Typography,
  Button,
  Chip,
  useTheme,
} from "@mui/material";
import {
  PersonOutline,
  AdminPanelSettingsOutlined,
  InfoOutlined,
} from "@mui/icons-material";
import { usePreferences } from "../../context/PreferencesContext";
import { demoBrand } from "../../config/demoBrand";

/**
 * Login da DEMONSTRAÇÃO.
 *
 * Não há autenticação real: dois botões entram como "Usuário" (staff) ou
 * "Administrador" (admin). Toda a identidade visual é genérica (ver `demoBrand`).
 */
export const Login = () => {
  const { loginAsUser, loginAsAdmin } = useAuth();
  const { preferences } = usePreferences();
  const theme = useTheme();

  const enter = (as: "user" | "admin") => {
    if (as === "admin") loginAsAdmin();
    else loginAsUser();
    // HashRouter: aponta a rota inicial; o AppRouter remonta a árvore autenticada.
    window.location.hash = `#${preferences.defaultLanding}`;
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        width: "100vw",
        display: "flex",
        flexDirection: "row",
        backgroundColor: theme.palette.background.paper,
        overflow: "hidden",
      }}
    >
      {/* Painel esquerdo — branding (oculto em telas menores) */}
      <Box
        sx={{
          display: { xs: "none", md: "flex" },
          flexDirection: "column",
          justifyContent: "space-between",
          width: "50%",
          background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 100%)`,
          p: { md: 6, lg: 8 },
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Círculos geométricos decorativos */}
        {[450, 650, 850].map((size, i) => (
          <Box
            key={size}
            sx={{
              position: "absolute",
              bottom: `${-5 - i * 10}%`,
              left: `${-5 - i * 10}%`,
              width: size,
              height: size,
              borderRadius: "50%",
              border: `1px solid rgba(255, 255, 255, ${0.18 - i * 0.05})`,
              pointerEvents: "none",
            }}
          />
        ))}

        {/* Logo (monograma genérico) */}
        <Box
          component="img"
          src={`${import.meta.env.BASE_URL}logo_clean.svg`}
          alt={demoBrand.appName}
          sx={{
            height: 48,
            width: "auto",
            objectFit: "contain",
            filter: "brightness(0) invert(1)",
            alignSelf: "flex-start",
            opacity: 0.9,
          }}
        />

        {/* Conteúdo institucional */}
        <Box sx={{ zIndex: 1, my: "auto" }}>
          <Typography
            variant="h3"
            sx={{
              color: "#ffffff",
              fontWeight: 700,
              mb: 2,
              letterSpacing: "-0.5px",
              lineHeight: 1.2,
              fontFamily: "'Poppins', sans-serif",
            }}
          >
            {demoBrand.appName}
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: "rgba(255, 255, 255, 0.85)",
              fontSize: "1.1rem",
              fontWeight: 300,
              lineHeight: 1.6,
              maxWidth: 420,
              fontFamily: "'Poppins', sans-serif",
            }}
          >
            {demoBrand.tagline}
          </Typography>
        </Box>

        <Chip
          icon={<InfoOutlined sx={{ color: "#fff !important" }} />}
          label="Demonstração pública — dados fictícios"
          sx={{
            alignSelf: "flex-start",
            color: "#fff",
            bgcolor: "rgba(255,255,255,0.15)",
            fontWeight: 500,
            zIndex: 1,
          }}
        />
      </Box>

      {/* Painel direito — acesso */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: { xs: "100%", md: "50%" },
          p: { xs: 4, sm: 8, md: 10, lg: 12 },
          backgroundColor: theme.palette.background.paper,
        }}
      >
        <Box sx={{ mb: 5, maxWidth: 450, mx: "auto", width: "100%" }}>
          <Typography
            variant="h4"
            sx={{
              fontWeight: 700,
              color: theme.palette.text.primary,
              mb: 1.5,
              fontFamily: "'Poppins', sans-serif",
            }}
          >
            Bem-vindo!
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: theme.palette.text.secondary,
              fontFamily: "'Poppins', sans-serif",
            }}
          >
            Escolha um perfil para explorar o sistema. Nenhum cadastro é
            necessário — é apenas uma demonstração.
          </Typography>
        </Box>

        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            maxWidth: 450,
            mx: "auto",
            width: "100%",
          }}
        >
          <Button
            variant="contained"
            size="large"
            startIcon={<PersonOutline />}
            onClick={() => enter("user")}
            sx={{
              paddingY: 1.8,
              fontSize: "1rem",
              fontWeight: 600,
              borderRadius: "50px",
              textTransform: "none",
              boxShadow: "0 4px 14px rgba(29, 99, 196, 0.3)",
            }}
          >
            Entrar como Usuário
          </Button>

          <Button
            variant="outlined"
            size="large"
            startIcon={<AdminPanelSettingsOutlined />}
            onClick={() => enter("admin")}
            sx={{
              paddingY: 1.8,
              fontSize: "1rem",
              fontWeight: 600,
              borderRadius: "50px",
              textTransform: "none",
            }}
          >
            Entrar como Administrador
          </Button>

          <Typography
            variant="caption"
            sx={{
              mt: 2,
              color: theme.palette.text.secondary,
              textAlign: "center",
              lineHeight: 1.5,
            }}
          >
            {demoBrand.demoNotice}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};
