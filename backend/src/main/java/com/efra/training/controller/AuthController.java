package com.efra.training.controller;

import com.efra.training.model.Athlete;
import com.efra.training.model.User;
import com.efra.training.repository.UserRepository;
import com.efra.training.service.CurrentAthleteService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private CurrentAthleteService currentAthleteService;

    @PostMapping("/register")
    public ResponseEntity<?> registerLocal(@RequestBody Map<String, String> request) {
        String rawEmail = request.get("email");
        String rawName = request.get("name");
        String rawPassword = request.get("password");

        if (rawEmail == null || rawEmail.isBlank() || rawPassword == null || rawPassword.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "E-mail e senha são obrigatórios."));
        }
        String email = rawEmail.trim().toLowerCase();
        String name = (rawName != null && !rawName.isBlank()) ? rawName.trim() : email.split("@")[0];

        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "E-mail já cadastrado!"));
        }

        User user = new User();
        user.setName(name);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(rawPassword));
        user.setAuthProvider("LOCAL");
        user = userRepository.save(user);

        Athlete athlete = currentAthleteService.ensureAthleteForUser(user);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "message", "Usuário criado com sucesso!",
                "user", Map.of(
                        "id", user.getId(),
                        "athleteId", athlete.getId(),
                        "name", user.getName(),
                        "email", user.getEmail()
                )
        ));
    }

    @PostMapping("/login")
    public ResponseEntity<?> loginLocal(
            @RequestBody Map<String, String> request,
            HttpServletRequest httpRequest) {
        String email = request.get("email") != null ? request.get("email").trim().toLowerCase() : "";
        String password = request.get("password") != null ? request.get("password") : "";

        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);

        if (userOpt.isPresent() && "LOCAL".equals(userOpt.get().getAuthProvider())) {
            User user = userOpt.get();
            if (passwordEncoder.matches(password, user.getPassword())) {
                establishSecuritySession(user, httpRequest);
                Athlete athlete = currentAthleteService.ensureAthleteForUser(user);
                return ResponseEntity.ok(Map.of(
                        "status", "success",
                        "user", Map.of(
                                "id", user.getId(),
                                "athleteId", athlete.getId(),
                                "name", athlete.getName(),
                                "email", athlete.getEmail()
                        )
                ));
            }
        }
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Usuário ou senha incorretos."));
    }

    @PostMapping("/google")
    public ResponseEntity<?> loginGoogle(
            @RequestBody Map<String, String> request,
            HttpServletRequest httpRequest) {
        String rawEmail = request.get("email");
        if (rawEmail == null || rawEmail.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "E-mail Google inválido."));
        }
        String email = rawEmail.trim().toLowerCase();
        String name = request.get("name") != null && !request.get("name").isBlank()
                ? request.get("name").trim()
                : email.split("@")[0];
        String providerId = request.get("providerId");

        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        User user;

        if (userOpt.isPresent()) {
            user = userOpt.get();
            if (user.getProviderId() == null && providerId != null) {
                user.setProviderId(providerId);
                user = userRepository.save(user);
            }
        } else {
            user = new User();
            user.setEmail(email);
            user.setName(name);
            user.setAuthProvider("GOOGLE");
            user.setProviderId(providerId);
            user = userRepository.save(user);
        }

        establishSecuritySession(user, httpRequest);
        Athlete athlete = currentAthleteService.ensureAthleteForUser(user);

        return ResponseEntity.ok(Map.of(
                "status", "success",
                "user", Map.of(
                        "id", user.getId(),
                        "athleteId", athlete.getId(),
                        "name", athlete.getName(),
                        "email", athlete.getEmail()
                )
        ));
    }

    @GetMapping("/me")
    public ResponseEntity<?> getCurrentSessionUser() {
        Athlete athlete = currentAthleteService.requireAuthenticatedAthlete();
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(athlete.getEmail());
        Long userId = userOpt.map(User::getId).orElse(athlete.getId());
        return ResponseEntity.ok(Map.of(
                "status", "success",
                "user", Map.of(
                        "id", userId,
                        "athleteId", athlete.getId(),
                        "name", athlete.getName(),
                        "email", athlete.getEmail()
                )
        ));
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest httpRequest) {
        SecurityContextHolder.clearContext();
        HttpSession session = httpRequest.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        return ResponseEntity.ok(Map.of("status", "logged_out"));
    }

    private void establishSecuritySession(User user, HttpServletRequest httpRequest) {
        UsernamePasswordAuthenticationToken authenticationToken =
                new UsernamePasswordAuthenticationToken(
                        user.getEmail(),
                        null,
                        AuthorityUtils.createAuthorityList("ROLE_USER")
                );
        SecurityContext securityContext = SecurityContextHolder.createEmptyContext();
        securityContext.setAuthentication(authenticationToken);
        SecurityContextHolder.setContext(securityContext);
        httpRequest.getSession(true).setAttribute(
                HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,
                securityContext
        );
    }
}
