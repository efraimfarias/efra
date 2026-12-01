package com.efra.training.controller;

import com.efra.training.model.User;
import com.efra.training.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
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

    @PostMapping("/register")
    public ResponseEntity<?> registerLocal(@RequestBody Map<String, String> request) {
        if(userRepository.findByEmail(request.get("email")).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("message", "E-mail já cadastrado!"));
        }
        User user = new User();
        user.setName(request.get("name"));
        user.setEmail(request.get("email"));
        user.setPassword(passwordEncoder.encode(request.get("password")));
        user.setAuthProvider("LOCAL");
        userRepository.save(user);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("message", "Usuário criado com sucesso!"));
    }

        // 🔑 Endpoint de Login Tradicional Atualizado com Contexto de Segurança Oficinal
    @PostMapping("/login")
    public org.springframework.http.ResponseEntity<?> loginLocal(
            @RequestBody java.util.Map<String, String> request, 
            jakarta.servlet.http.HttpServletRequest httpRequest) { // 🚀 ADICIONADO: httpRequest para persistir a sessão
        
        java.util.Optional<com.efra.training.model.User> userOpt = userRepository.findByEmail(request.get("email"));

        if (userOpt.isPresent() && "LOCAL".equals(userOpt.get().getAuthProvider())) {
            com.efra.training.model.User user = userOpt.get();
            
            if (passwordEncoder.matches(request.get("password"), user.getPassword())) {
                
                // 🚀 O SEGREDO: Cria uma credencial oficial de autenticação reconhecida pelo Spring Security
                org.springframework.security.authentication.UsernamePasswordAuthenticationToken authenticationToken =
                        new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                                user.getEmail(), null, org.springframework.security.core.authority.AuthorityUtils.createAuthorityList("ROLE_USER")
                        );

                // Injeta a autenticação no contexto do Spring Security
                org.springframework.security.core.context.SecurityContext securityContext = 
                        org.springframework.security.core.context.SecurityContextHolder.createEmptyContext();
                securityContext.setAuthentication(authenticationToken);
                org.springframework.security.core.context.SecurityContextHolder.setContext(securityContext);

                // 🔑 CRUCIAL: Salva o carimbo de autenticação de forma estável na sessão HTTP vinculada ao Cookie JSESSIONID
                httpRequest.getSession().setAttribute(
                        org.springframework.security.web.context.HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, 
                        securityContext
                );

                return org.springframework.http.ResponseEntity.ok(java.util.Map.of(
                    "status", "success",
                    "user", java.util.Map.of("id", user.getId(), "name", user.getName(), "email", user.getEmail())
                ));
            }
        }
        return org.springframework.http.ResponseEntity.status(org.springframework.http.HttpStatus.UNAUTHORIZED)
                .body(java.util.Map.of("message", "Usuário ou senha incorretos."));
    }


    @PostMapping("/google")
    public ResponseEntity<?> loginGoogle(@RequestBody Map<String, String> request) {
        String email = request.get("email");
        String name = request.get("name");
        String providerId = request.get("providerId");

        Optional<User> userOpt = userRepository.findByEmail(email);
        User user;

        if (userOpt.isPresent()) {
            user = userOpt.get();
            if (user.getProviderId() == null) {
                user.setProviderId(providerId);
                userRepository.save(user);
            }
        } else {
            user = new User();
            user.setEmail(email);
            user.setName(name);
            user.setAuthProvider("GOOGLE");
            user.setProviderId(providerId);
            userRepository.save(user);
        }

        return ResponseEntity.ok(Map.of(
            "status", "success",
            "user", Map.of("name", user.getName(), "email", user.getEmail())
        ));
    }
}
