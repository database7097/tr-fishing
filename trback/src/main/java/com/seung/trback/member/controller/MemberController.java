package com.seung.trback.member.controller;

import com.seung.trback.global.jwt.MemberPrincipal;
import com.seung.trback.member.dto.MemberResponse;
import com.seung.trback.member.dto.PasswordChangeRequest;
import com.seung.trback.member.service.MemberService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/members")
@RequiredArgsConstructor
public class MemberController {

    private final MemberService memberService;

    @GetMapping("/me")
    public MemberResponse me(@AuthenticationPrincipal MemberPrincipal principal) {
        return memberService.getMember(principal.id());
    }

    @PatchMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal MemberPrincipal principal,
                               @Valid @RequestBody PasswordChangeRequest request) {
        memberService.changePassword(principal.id(), request);
    }
}
